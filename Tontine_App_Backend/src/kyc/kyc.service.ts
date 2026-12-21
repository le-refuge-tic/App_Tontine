import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, In, QueryFailedError, Repository } from 'typeorm';
import {
  ActionAdmin,
  TypeActionAdmin,
} from '../admin/entities/action-admin.entity';
import type { PageResultat } from '../admin/dto/admin.dto';
import { TypeNotification } from '../common/enums';
import { NotificationService } from '../notification/notification.service';
import { RechercheKycDto, SoumettreKycDto } from './dto/kyc.dto';
import {
  DossierKyc,
  StatutKyc,
  TypePieceIdentite,
} from './entities/dossier-kyc.entity';
import { PieceKyc, TypePhotoKyc } from './entities/piece-kyc.entity';
import { EtatKyc, lireEtatKyc } from './etat-kyc.util';
import { extensionImage, typeMimeImage } from './image.util';
import {
  PlafondRetraitKycService,
  SituationPlafond,
} from './plafond-retrait-kyc.service';
import { STOCKAGE_FICHIERS } from './stockage/stockage-fichiers.interface';
import type { StockageFichiers } from './stockage/stockage-fichiers.interface';

/** Fichiers reçus par `POST /kyc` (un au plus par champ). */
export type PhotosKycRecues = Partial<
  Record<TypePhotoKyc, Express.Multer.File[] | undefined>
>;

/** Réponse de `GET /kyc/moi` et de `POST /kyc`. */
export interface EtatKycVue extends EtatKyc {
  plafond: Omit<SituationPlafond, 'statutKyc'>;
  /** Âge minimum pour envoyer un dossier (le mobile vérifie avant l'envoi). */
  ageMinimum: number;
}

/** Ligne de `GET /admin/kyc`. */
export interface ResumeDossierKyc {
  id: number;
  statut: StatutKyc;
  nomComplet: string;
  typePiece: TypePieceIdentite;
  soumisLe: Date;
  decideLe: Date | null;
  membre: { id: number; nom: string; phone: string; codePays: string };
}

/** `GET /admin/kyc/:id`. */
export interface DetailDossierKyc {
  dossier: DossierKyc;
  /** Autres dossiers du même membre (refus précédents), du plus récent au plus ancien. */
  historique: Array<
    Pick<DossierKyc, 'id' | 'statut' | 'soumisLe' | 'decideLe' | 'motifRefus'>
  >;
}

const STATUTS_ACTIFS = [StatutKyc.EN_ATTENTE, StatutKyc.VERIFIE];
const DATE_NAISSANCE_MIN = '1900-01-01';
/** Âge minimum pour envoyer un dossier KYC : être majeur (Pédro, 21/12/2026). */
export const AGE_MINIMUM_KYC = 18;

/**
 * Vérification d'identité (KYC), décisions du 21/12/2026 : le membre envoie
 * son dossier (texte + photos), un administrateur le valide ou le refuse sur
 * le site. Sans KYC vérifié, les retraits sont plafonnés
 * (`PlafondRetraitKycService`).
 */
@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);

  constructor(
    @InjectRepository(DossierKyc)
    private readonly dossierRepo: Repository<DossierKyc>,
    @Inject(STOCKAGE_FICHIERS)
    private readonly stockage: StockageFichiers,
    private readonly plafond: PlafondRetraitKycService,
    private readonly notifications: NotificationService,
  ) {}

  // ─── Membre ────────────────────────────────────────────────────────────────

  async etatMembre(membreId: number): Promise<EtatKycVue> {
    const manager = this.dossierRepo.manager;
    const [etat, situation] = await Promise.all([
      lireEtatKyc(manager, membreId),
      this.plafond.situation(manager, membreId),
    ]);
    const { statutKyc: _statut, ...plafond } = situation;
    return { ...etat, plafond, ageMinimum: AGE_MINIMUM_KYC };
  }

  /**
   * Enregistre un dossier. Les photos vont d'abord dans le stockage externe
   * (hors transaction : un appel réseau ne doit pas garder la base
   * verrouillée), puis le dossier en base. Si la base refuse (dossier envoyé
   * deux fois en même temps), les photos restent orphelines dans le stockage,
   * sans lien vers personne : sans danger.
   */
  async soumettre(
    membreId: number,
    dto: SoumettreKycDto,
    fichiers: PhotosKycRecues,
  ): Promise<EtatKycVue> {
    verifierDateNaissance(dto.dateNaissance);
    const photos = lirePhotos(dto.typePiece, fichiers);

    const actif = await this.dossierRepo.findOne({
      where: { membre: { id: membreId }, statut: In(STATUTS_ACTIFS) },
    });
    if (actif) throw conflitDossierActif(actif.statut);

    const dossierCle = `kyc/${membreId}/${randomUUID()}`;
    const pieces: Array<
      Pick<PieceKyc, 'type' | 'cleStockage' | 'typeMime' | 'taille'>
    > = [];
    for (const photo of photos) {
      const cleStockage = `${dossierCle}/${photo.type}.${extensionImage(photo.typeMime)}`;
      try {
        await this.stockage.deposer(cleStockage, photo.contenu, photo.typeMime);
      } catch (erreur) {
        if (erreur instanceof HttpException) throw erreur;
        this.logger.error(
          `Envoi d'une photo KYC impossible (membre ${membreId}) : ${String(erreur)}`,
        );
        throw new ServiceUnavailableException(
          'Envoi des photos impossible pour le moment. Réessaie plus tard.',
        );
      }
      pieces.push({
        type: photo.type,
        cleStockage,
        typeMime: photo.typeMime,
        taille: photo.contenu.length,
      });
    }

    try {
      await this.dossierRepo.manager.transaction(async (manager) => {
        const dossier = await manager.getRepository(DossierKyc).save(
          manager.getRepository(DossierKyc).create({
            membre: { id: membreId },
            statut: StatutKyc.EN_ATTENTE,
            nomComplet: dto.nomComplet,
            dateNaissance: dto.dateNaissance,
            adresse: dto.adresse,
            typePiece: dto.typePiece,
            numeroPiece: dto.numeroPiece,
            motifRefus: null,
            decideLe: null,
            decidePar: null,
          }),
        );
        const repoPieces = manager.getRepository(PieceKyc);
        await repoPieces.save(
          pieces.map((p) =>
            repoPieces.create({ ...p, dossier: { id: dossier.id } }),
          ),
        );
      });
    } catch (erreur) {
      if (estViolationUnicite(erreur)) {
        this.logger.warn(
          `Dossier KYC envoyé deux fois (membre ${membreId}) : photos orphelines sous ${dossierCle}.`,
        );
        throw new ConflictException(
          'Ton dossier est déjà en cours de vérification.',
        );
      }
      throw erreur;
    }
    return this.etatMembre(membreId);
  }

  // ─── Administrateur ────────────────────────────────────────────────────────

  async lister(f: RechercheKycDto): Promise<PageResultat<ResumeDossierKyc>> {
    const [dossiers, total] = await this.dossierRepo
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.membre', 'm')
      .where('d.statut = :statut', { statut: f.statut })
      // Les plus anciens d'abord quand on traite la file d'attente.
      .orderBy('d.soumisLe', f.statut === StatutKyc.EN_ATTENTE ? 'ASC' : 'DESC')
      .addOrderBy('d.id', 'ASC')
      .skip((f.page - 1) * f.limite)
      .take(f.limite)
      .getManyAndCount();
    return {
      elements: dossiers.map((d) => ({
        id: d.id,
        statut: d.statut,
        nomComplet: d.nomComplet,
        typePiece: d.typePiece,
        soumisLe: d.soumisLe,
        decideLe: d.decideLe,
        membre: {
          id: d.membre.id,
          nom: d.membre.nom,
          phone: d.membre.phone,
          codePays: d.membre.codePays,
        },
      })),
      total,
      page: f.page,
      limite: f.limite,
    };
  }

  async detail(id: number): Promise<DetailDossierKyc> {
    const dossier = await this.dossierRepo.findOne({
      where: { id },
      relations: { membre: true, pieces: true, decidePar: true },
    });
    if (!dossier) throw new NotFoundException('Dossier KYC introuvable.');
    if (dossier.decidePar) {
      // Seuls l'identifiant et le nom de l'administrateur sont utiles.
      dossier.decidePar = {
        id: dossier.decidePar.id,
        nom: dossier.decidePar.nom,
      } as DossierKyc['decidePar'];
    }
    const historique = await this.dossierRepo
      .createQueryBuilder('d')
      .select(['d.id', 'd.statut', 'd.soumisLe', 'd.decideLe', 'd.motifRefus'])
      .where('d.membre_id = :membreId', { membreId: dossier.membre.id })
      .andWhere('d.id <> :id', { id })
      .orderBy('d.soumisLe', 'DESC')
      .getMany();
    return { dossier, historique };
  }

  /** Photo d'un dossier, pour un administrateur. Chaque lecture est journalisée. */
  async lirePhoto(
    adminId: number,
    dossierId: number,
    type: TypePhotoKyc,
  ): Promise<{ contenu: Buffer; typeMime: string }> {
    const piece = await this.dossierRepo.manager
      .getRepository(PieceKyc)
      .createQueryBuilder('p')
      .addSelect('p.cleStockage')
      .innerJoinAndSelect('p.dossier', 'd')
      .innerJoinAndSelect('d.membre', 'm')
      .where('d.id = :dossierId', { dossierId })
      .andWhere('p.type = :type', { type })
      .getOne();
    if (!piece) throw new NotFoundException('Photo introuvable.');

    let contenu: Buffer;
    try {
      contenu = await this.stockage.lire(piece.cleStockage);
    } catch (erreur) {
      if (erreur instanceof HttpException) throw erreur;
      this.logger.error(
        `Lecture d'une photo KYC impossible (dossier ${dossierId}) : ${String(erreur)}`,
      );
      throw new ServiceUnavailableException(
        'Photo illisible pour le moment. Réessaie plus tard.',
      );
    }
    await journaliser(this.dossierRepo.manager, {
      adminId,
      membreId: piece.dossier.membre.id,
      action: TypeActionAdmin.CONSULTER_PHOTO_KYC,
      dossierId,
      details: { photo: type },
    });
    return { contenu, typeMime: piece.typeMime };
  }

  valider(adminId: number, dossierId: number): Promise<DetailDossierKyc> {
    return this.decider(adminId, dossierId, StatutKyc.VERIFIE, null);
  }

  refuser(
    adminId: number,
    dossierId: number,
    motif: string,
  ): Promise<DetailDossierKyc> {
    return this.decider(adminId, dossierId, StatutKyc.REFUSE, motif);
  }

  /**
   * Valide ou refuse un dossier `en_attente`. Le statut ne change qu'avec la
   * condition « encore en attente » dans la requête : deux administrateurs
   * qui décident en même temps ne peuvent pas tous les deux réussir.
   */
  private async decider(
    adminId: number,
    dossierId: number,
    statut: StatutKyc.VERIFIE | StatutKyc.REFUSE,
    motif: string | null,
  ): Promise<DetailDossierKyc> {
    const dossier = await this.dossierRepo.findOne({
      where: { id: dossierId },
      relations: { membre: true },
    });
    if (!dossier) throw new NotFoundException('Dossier KYC introuvable.');
    const membreId = dossier.membre.id;

    await this.dossierRepo.manager.transaction(async (manager) => {
      const resultat = await manager
        .createQueryBuilder()
        .update(DossierKyc)
        .set({
          statut,
          motifRefus: motif,
          decideLe: () => 'now()',
          decidePar: { id: adminId },
        })
        .where('id = :dossierId', { dossierId })
        .andWhere('statut = :attente', { attente: StatutKyc.EN_ATTENTE })
        .execute();
      if (!resultat.affected) {
        throw new ConflictException('Ce dossier a déjà été traité.');
      }
      await journaliser(manager, {
        adminId,
        membreId,
        action:
          statut === StatutKyc.VERIFIE
            ? TypeActionAdmin.VALIDER_KYC
            : TypeActionAdmin.REFUSER_KYC,
        dossierId,
        details: motif ? { motif } : null,
      });
    });

    // Après la transaction : une notification ratée n'annule pas la décision.
    try {
      await this.notifications.create({
        membreId,
        type:
          statut === StatutKyc.VERIFIE
            ? TypeNotification.KYC_VERIFIE
            : TypeNotification.KYC_REFUSE,
        message:
          statut === StatutKyc.VERIFIE
            ? 'Ton identité est vérifiée : tes retraits ne sont plus plafonnés.'
            : `Ta vérification d'identité a été refusée : ${motif}. Tu peux renvoyer ton dossier depuis les Paramètres.`,
      });
    } catch (erreur) {
      this.logger.error(
        `Notification KYC non envoyée (membre ${membreId}) : ${String(erreur)}`,
      );
    }
    return this.detail(dossierId);
  }
}

// ─── Fonctions internes ─────────────────────────────────────────────────────

interface PhotoLue {
  type: TypePhotoKyc;
  contenu: Buffer;
  typeMime: string;
}

/** Date passée, après 1900. Aucun âge minimum : pas décidé par M. Roland. */
function verifierDateNaissance(date: string, maintenant = new Date()): void {
  const aujourdhui = maintenant.toISOString().slice(0, 10);
  if (date < DATE_NAISSANCE_MIN || date >= aujourdhui) {
    throw new BadRequestException('Date de naissance invalide.');
  }
  // Majeur si né au plus tard le même jour, AGE_MINIMUM_KYC ans plus tôt.
  // Comparaison de textes AAAA-MM-JJ : valable aussi un 29 février.
  const annee = Number(aujourdhui.slice(0, 4)) - AGE_MINIMUM_KYC;
  const limite = `${String(annee).padStart(4, '0')}${aujourdhui.slice(4)}`;
  if (date > limite) {
    throw new BadRequestException(
      `Il faut avoir au moins ${AGE_MINIMUM_KYC} ans pour vérifier son identité.`,
    );
  }
}

/**
 * Photos obligatoires : recto et selfie, et verso sauf pour un passeport.
 * Le format est reconnu au contenu du fichier (JPEG, PNG ou WebP).
 */
function lirePhotos(
  typePiece: TypePieceIdentite,
  fichiers: PhotosKycRecues,
): PhotoLue[] {
  const attendues = [TypePhotoKyc.RECTO, TypePhotoKyc.SELFIE];
  if (typePiece !== TypePieceIdentite.PASSEPORT) {
    attendues.splice(1, 0, TypePhotoKyc.VERSO);
  }
  const photos: PhotoLue[] = [];
  for (const type of attendues) {
    const fichier = fichiers[type]?.[0];
    if (!fichier || fichier.size === 0) {
      throw new BadRequestException(`Photo manquante : ${type}.`);
    }
    const typeMime = typeMimeImage(fichier.buffer);
    if (!typeMime) {
      throw new BadRequestException(
        `Photo « ${type} » : format refusé (JPEG, PNG ou WebP seulement).`,
      );
    }
    photos.push({ type, contenu: fichier.buffer, typeMime });
  }
  return photos;
}

function conflitDossierActif(statut: StatutKyc): ConflictException {
  return new ConflictException(
    statut === StatutKyc.VERIFIE
      ? 'Ton identité est déjà vérifiée.'
      : 'Ton dossier est déjà en cours de vérification.',
  );
}

function estViolationUnicite(erreur: unknown): boolean {
  return (
    erreur instanceof QueryFailedError &&
    (erreur.driverError as { code?: string } | undefined)?.code === '23505'
  );
}

async function journaliser(
  manager: EntityManager,
  entree: {
    adminId: number;
    membreId: number;
    action: TypeActionAdmin;
    dossierId: number;
    details: Record<string, unknown> | null;
  },
): Promise<void> {
  const repo = manager.getRepository(ActionAdmin);
  await repo.save(
    repo.create({
      admin: { id: entree.adminId },
      membreCible: { id: entree.membreId },
      action: entree.action,
      entite: 'dossier_kyc',
      entiteId: String(entree.dossierId),
      details: entree.details,
    }),
  );
}
