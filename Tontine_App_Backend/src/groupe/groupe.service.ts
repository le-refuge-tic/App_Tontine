import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  IsNull,
  QueryFailedError,
  Repository,
} from 'typeorm';
import {
  StatutMembre,
  StatutTransaction,
  TypeNotification,
  TypeTransaction,
} from '../common/enums';
import {
  ajouterJours,
  dateLocaleISO,
  decomposerISO,
  nombreJoursMois,
} from '../common/utils/dates.util';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { PaysService } from '../pays/pays.service';
import {
  calculerMaxMains,
  dateDuTour,
  estOrdreComplet,
  genererCodeInvitation,
  lireTailles,
  listerMains,
  melanger,
  normaliserCodeInvitation,
} from './calcul-groupe';
import { Transaction } from '../transaction/entities/transaction.entity';
import {
  EcheanceLue,
  lireEcheances,
  mettreAJourSiBesoin,
  soldeDansGroupe,
  sommeParMembre,
} from './argent-groupe';
import {
  calculerCommission,
  dettesDe,
  estAttendue,
  payablesPourAutrui,
  resteAPayer,
} from './repartition-groupe';
import { notifierGroupe } from './notifier-groupe';
import {
  ApercuGroupeDto,
  CreerGroupeDto,
  RejoindreGroupeDto,
} from './dto/groupe.dto';
import { AdhesionGroupe } from './entities/adhesion-groupe.entity';
import { EcheanceGroupe } from './entities/echeance-groupe.entity';
import {
  Groupe,
  ModeOrdreGroupe,
  RythmeGroupe,
  StatutGroupe,
} from './entities/groupe.entity';
import { MainGroupe } from './entities/main-groupe.entity';
import { StatutTourGroupe, TourGroupe } from './entities/tour-groupe.entity';
import { REGLES_GROUPE } from './regles-groupe';
import type { NiveauScore } from '../score/calcul-score';

/** Le premier tour a lieu au plus tard ce nombre de jours après aujourd'hui. */
export const DELAI_DEPART_MAX_JOURS = 60;

/** L'accueil montre un tour à payer à partir de ce nombre de jours avant sa date. */
export const DELAI_TOUR_PROCHE_JOURS = 5;

/** Codes tirés au plus pour un nouveau groupe (un doublon est déjà très rare). */
const ESSAIS_CODE_MAX = 5;

/** Un tour de l'ordre : proposé (avant le lancement) ou définitif. */
export interface TourAffiche {
  numero: number;
  date: string;
  membreId: number;
  nom: string;
  /** Null tant que le groupe n'est pas lancé. */
  argent: {
    statut: StatutTourGroupe;
    /** Argent arrivé pour ce tour, retards payés compris. */
    recu: number;
    commission: number;
    /** Membres qui n'ont pas (tout) payé ce tour. */
    impayes: { membreId: number; nom: string; reste: number }[];
    /** Parts payées par le créateur du groupe à la place d'un membre. */
    payesParAutrui: { membreId: number; nom: string; payePar: string }[];
  } | null;
}

/** Tour où il reste à payer. */
export interface VersementAFaire {
  numero: number;
  date: string;
  reste: number;
  enRetard: boolean;
  /** Un paiement est en cours pour ce tour. */
  enAttente: boolean;
}

/** Groupe qui attend quelque chose de moi, pour l'accueil. */
export interface GroupeAFaire {
  groupeId: number;
  nom: string;
  disponible: number;
  mesRetards: number;
  /** Prochain tour à payer, s'il est proche. */
  prochain: VersementAFaire | null;
}

/** Mon argent dans un groupe lancé. */
export interface MonArgentGroupe {
  /** Ce que je peux retirer. */
  disponible: number;
  retraitEnAttente: number;
  /** Total de mes retards (tours clôturés). */
  mesRetards: number;
  /** Tours où il me reste à payer, du plus ancien au plus récent. */
  mesVersements: VersementAFaire[];
  /**
   * Ce que je peux payer à la place des autres (créateur seulement, sinon null).
   * Seulement les membres qui ont quelque chose à payer.
   */
  aPayerPourAutrui:
    { membreId: number; versements: VersementAFaire[] }[] | null;
}

export interface ResumeGroupe {
  id: number;
  nom: string;
  statut: StatutGroupe;
  cotisation: number;
  nombreMains: number;
  mainsPrises: number;
  mainsRestantes: number;
  maxMainsParPersonne: number;
  /** Cagnotte d'un tour si tout le monde paie. */
  cagnotte: number;
  tauxCommission: number;
  /** Commission de l'application à chaque tour. */
  commissionParTour: number;
  rythme: RythmeGroupe;
  modeOrdre: ModeOrdreGroupe;
  dateDepart: string;
  dateDernierTour: string;
  createur: { id: number; nom: string };
}

export interface MonGroupe extends ResumeGroupe {
  estCreateur: boolean;
  mesMains: number;
  /** Ce que je verse à chaque tour (toutes mes mains). */
  monVersementParTour: number;
}

export interface DetailGroupe extends MonGroupe {
  /** Null pour les autres membres : seul le créateur invite. */
  codeInvitation: string | null;
  membres: {
    membreId: number;
    nom: string;
    nombreMains: number;
    estCreateur: boolean;
    ordreAccepte: boolean;
    /** Titre de fiabilité (calcul de la nuit), jamais les points. */
    niveau: NiveauScore;
  }[];
  /** Ordre proposé ou définitif ; null s'il n'existe pas encore. */
  tours: TourAffiche[] | null;
  /** Ce qui empêche de lancer le groupe ; null si tout est prêt (ou déjà lancé). */
  blocageLancement: string | null;
  /** Null tant que le groupe n'est pas lancé. */
  argent: MonArgentGroupe | null;
}

/**
 * Tontine de groupe : former un groupe, fixer l'ordre, lancer, consulter.
 * L'argent change de mains dans `argent-groupe.ts`. Toute modification se fait sous le verrou de la ligne `groupes` :
 * deux invités ne peuvent pas prendre ensemble la dernière place.
 */
@Injectable()
export class GroupeService {
  constructor(
    @InjectRepository(Groupe)
    private readonly groupeRepo: Repository<Groupe>,
    private readonly parametres: ParametreSystemeService,
    private readonly paysService: PaysService,
  ) {}

  // ───────────── Lecture ─────────────

  async regles() {
    const [
      tailles,
      cotisationMinimale,
      cagnotteMaximale,
      part,
      tauxCommission,
    ] = await Promise.all([
      this.parametres.getString('groupe_tailles'),
      this.parametres.getNumber('groupe_cotisation_minimale'),
      this.parametres.getNumber('groupe_cagnotte_maximale'),
      this.parametres.getNumber('groupe_part_mains_par_personne'),
      this.parametres.getNumber('groupe_commission'),
    ]);
    return {
      tailles: lireTailles(tailles).map((nombreMains) => ({
        nombreMains,
        maxMainsParPersonne: calculerMaxMains(nombreMains, part),
        cotisationMaximale: Math.floor(cagnotteMaximale / nombreMains),
      })),
      cotisationMinimale,
      cagnotteMaximale,
      tauxCommission,
      rythmes: Object.values(RythmeGroupe),
      modesOrdre: Object.values(ModeOrdreGroupe),
      delaiDepartMaxJours: DELAI_DEPART_MAX_JOURS,
      reglement: REGLES_GROUPE,
    };
  }

  async lister(membreId: number): Promise<MonGroupe[]> {
    const miennes = await this.groupeRepo.manager
      .getRepository(AdhesionGroupe)
      .find({
        where: { membre: { id: membreId }, quitteLe: IsNull() },
        relations: { groupe: true },
      });
    if (miennes.length === 0) return [];
    const groupes = await this.groupeRepo.find({
      where: { id: In(miennes.map((a) => a.groupe.id)) },
      relations: { createur: true, adhesions: { membre: true } },
      order: { id: 'DESC' },
    });
    return groupes.map((g) => this.versMonGroupe(g, membreId));
  }

  /** Groupes lancés où j'ai un retard, un tour proche ou de l'argent à retirer. */
  async aFaire(membreId: number): Promise<GroupeAFaire[]> {
    const manager = this.groupeRepo.manager;
    const groupes = await this.groupeRepo.find({
      where: {
        statut: In([StatutGroupe.LANCE, StatutGroupe.TERMINE]),
        adhesions: { membre: { id: membreId }, quitteLe: IsNull() },
      },
      relations: { pays: true },
      order: { id: 'DESC' },
    });
    const lignes = await Promise.all(
      groupes.map(async (g): Promise<GroupeAFaire> => {
        const argent = await this.monArgent(
          manager,
          g.id,
          membreId,
          await lireEcheances(manager, g.id),
          null,
        );
        const limite = ajouterJours(
          dateLocaleISO(g.pays.fuseau),
          DELAI_TOUR_PROCHE_JOURS,
        );
        return {
          groupeId: g.id,
          nom: g.nom,
          disponible: argent.disponible,
          mesRetards: argent.mesRetards,
          prochain:
            argent.mesVersements.find((v) => !v.enRetard && v.date <= limite) ??
            null,
        };
      }),
    );
    return lignes.filter(
      (l) => l.disponible > 0 || l.mesRetards > 0 || l.prochain !== null,
    );
  }

  /** Détail à jour : clôture d'abord un tour arrivé à sa date. */
  async consulter(groupeId: number, membreId: number): Promise<DetailGroupe> {
    await mettreAJourSiBesoin(this.groupeRepo.manager, groupeId);
    return this.detail(groupeId, membreId);
  }

  /** 404 aussi quand le groupe existe mais que le membre n'en fait pas partie. */
  async detail(
    groupeId: number,
    membreId: number,
    manager: EntityManager = this.groupeRepo.manager,
  ): Promise<DetailGroupe> {
    const groupe = await this.charger(manager, groupeId);
    const adhesions = enCours(groupe);
    if (!adhesions.some((a) => a.membre.id === membreId)) {
      throw new NotFoundException('Groupe introuvable.');
    }
    const estCreateur = groupe.createur.id === membreId;
    const [echeances, niveaux] = await Promise.all([
      estDemarre(groupe) ? lireEcheances(manager, groupeId) : null,
      lireNiveaux(
        manager,
        adhesions.map((a) => a.membre.id),
      ),
    ]);
    return {
      ...this.versMonGroupe(groupe, membreId),
      codeInvitation:
        estCreateur && groupe.statut === StatutGroupe.EN_FORMATION
          ? groupe.codeInvitation
          : null,
      membres: adhesions.map((a) => ({
        membreId: a.membre.id,
        nom: a.membre.nom,
        nombreMains: a.nombreMains,
        estCreateur: a.membre.id === groupe.createur.id,
        ordreAccepte: a.ordreAccepteLe !== null,
        niveau: niveauDe(niveaux, a.membre.id),
      })),
      tours: await this.lireTours(manager, groupe, adhesions, echeances),
      blocageLancement:
        groupe.statut === StatutGroupe.EN_FORMATION
          ? blocageLancement(groupe, adhesions)
          : null,
      argent: echeances
        ? await this.monArgent(
            manager,
            groupeId,
            membreId,
            echeances,
            estCreateur
              ? adhesions
                  .map((a) => a.membre.id)
                  .filter((id) => id !== membreId)
              : null,
          )
        : null,
    };
  }

  /** Groupe vu par un invité : ni la liste des membres, ni leurs numéros. */
  async invitation(membreId: number, code: string) {
    const trouve = await this.trouverParCode(this.groupeRepo.manager, code);
    const [groupe, pays] = await Promise.all([
      this.charger(this.groupeRepo.manager, trouve.id),
      this.paysService.duMembre(membreId),
    ]);
    verifierPays(groupe, pays.code);
    const niveaux = await lireNiveaux(this.groupeRepo.manager, [
      groupe.createur.id,
    ]);
    const resume = this.resumer(groupe);
    return {
      ...resume,
      niveauCreateur: niveauDe(niveaux, groupe.createur.id),
      /** Nombres de mains encore possibles, et ce que chacun verse par tour. */
      choixMains: listerChoixMains(
        Math.min(resume.maxMainsParPersonne, resume.mainsRestantes),
        groupe.cotisation,
      ),
      dejaMembre: enCours(groupe).some((a) => a.membre.id === membreId),
      reglement: REGLES_GROUPE,
    };
  }

  // ───────────── Formation du groupe ─────────────

  /** Mêmes contrôles que la création, sans rien enregistrer. */
  async apercu(membreId: number, dto: ApercuGroupeDto) {
    const { regles } = await this.verifierNouveauGroupe(membreId, dto);
    const cagnotte = dto.cotisation * dto.nombreMains;
    return {
      cagnotte,
      tauxCommission: regles.tauxCommission,
      commissionParTour: calculerCommission(cagnotte, regles.tauxCommission),
      monVersementParTour: dto.cotisation * dto.mesMains,
      dateDepart: dto.dateDepart,
      dateDernierTour: dateDuTour(dto.dateDepart, dto.rythme, dto.nombreMains),
    };
  }

  private async verifierNouveauGroupe(membreId: number, dto: ApercuGroupeDto) {
    const [regles, pays] = await Promise.all([
      this.regles(),
      this.paysService.duMembre(membreId),
    ]);
    const taille = regles.tailles.find(
      (t) => t.nombreMains === dto.nombreMains,
    );
    if (!taille) {
      throw new BadRequestException(
        `Taille de groupe impossible. Tailles permises : ${regles.tailles.map((t) => t.nombreMains).join(', ')}.`,
      );
    }
    if (dto.cotisation < regles.cotisationMinimale) {
      throw new BadRequestException(
        `La cotisation doit être d'au moins ${regles.cotisationMinimale} ${pays.symboleDevise}.`,
      );
    }
    if (dto.cotisation > taille.cotisationMaximale) {
      throw new BadRequestException(
        `Pour un groupe de ${taille.nombreMains} mains, la cotisation ne peut pas dépasser ${taille.cotisationMaximale} ${pays.symboleDevise}.`,
      );
    }
    verifierNombreMains(dto.mesMains, taille.maxMainsParPersonne);
    verifierDateDepart(dto.dateDepart, dateLocaleISO(pays.fuseau));
    return { regles, pays, taille };
  }

  async creer(membreId: number, dto: CreerGroupeDto): Promise<DetailGroupe> {
    verifierVersionRegles(dto.versionRegles);
    const { regles, pays, taille } = await this.verifierNouveauGroupe(
      membreId,
      dto,
    );

    return avecCodeLibre((codeInvitation) =>
      this.groupeRepo.manager.transaction(async (manager) => {
        const repo = manager.getRepository(Groupe);
        const groupe = await repo.save(
          repo.create({
            nom: dto.nom,
            codeInvitation,
            createur: { id: membreId },
            pays: { code: pays.code },
            codePays: pays.code,
            cotisation: dto.cotisation,
            tauxCommission: regles.tauxCommission,
            nombreMains: dto.nombreMains,
            maxMainsParPersonne: taille.maxMainsParPersonne,
            rythme: dto.rythme,
            modeOrdre: dto.modeOrdre,
            dateDepart: dto.dateDepart,
          }),
        );
        await this.ajouterAdhesion(manager, groupe.id, membreId, dto);
        return this.detail(groupe.id, membreId, manager);
      }),
    );
  }

  async rejoindre(
    membreId: number,
    dto: RejoindreGroupeDto,
  ): Promise<DetailGroupe> {
    verifierVersionRegles(dto.versionRegles);
    const pays = await this.paysService.duMembre(membreId);
    return this.groupeRepo.manager.transaction(async (manager) => {
      const { id } = await this.trouverParCode(manager, dto.code);
      const { groupe, adhesions } = await this.verrouillerEnFormation(
        manager,
        id,
      );
      verifierPays(groupe, pays.code);
      if (adhesions.some((a) => a.membre.id === membreId)) {
        throw new ConflictException('Tu fais déjà partie de ce groupe.');
      }
      verifierNombreMains(dto.mesMains, groupe.maxMainsParPersonne);
      const restantes = groupe.nombreMains - compterMains(adhesions);
      if (dto.mesMains > restantes) {
        throw new ConflictException(
          restantes === 0
            ? 'Ce groupe est complet.'
            : `Il ne reste que ${restantes} main(s) dans ce groupe.`,
        );
      }
      await this.ajouterAdhesion(manager, id, membreId, dto);
      await this.oublierOrdre(manager, id);
      return this.detail(id, membreId, manager);
    });
  }

  async quitter(groupeId: number, membreId: number): Promise<void> {
    await this.groupeRepo.manager.transaction(async (manager) => {
      const { groupe, adhesions } = await this.verrouillerEnFormation(
        manager,
        groupeId,
        membreId,
      );
      if (groupe.createur.id === membreId) {
        throw new ConflictException(
          'Tu as créé ce groupe : tu peux l’annuler, mais pas le quitter.',
        );
      }
      await this.sortir(manager, groupeId, adhesions, membreId);
    });
  }

  async retirerMembre(
    groupeId: number,
    createurId: number,
    membreId: number,
  ): Promise<DetailGroupe> {
    return this.groupeRepo.manager.transaction(async (manager) => {
      const { adhesions } = await this.verrouillerCreateur(
        manager,
        groupeId,
        createurId,
      );
      if (membreId === createurId) {
        throw new BadRequestException(
          'Tu ne peux pas te retirer de ton propre groupe.',
        );
      }
      await this.sortir(manager, groupeId, adhesions, membreId);
      return this.detail(groupeId, createurId, manager);
    });
  }

  async annuler(groupeId: number, createurId: number): Promise<DetailGroupe> {
    return this.groupeRepo.manager.transaction(async (manager) => {
      await this.verrouillerCreateur(manager, groupeId, createurId);
      await manager.getRepository(Groupe).update(groupeId, {
        statut: StatutGroupe.ANNULE,
        annuleLe: new Date(),
      });
      return this.detail(groupeId, createurId, manager);
    });
  }

  // ───────────── Ordre et lancement ─────────────

  /** Nouvel ordre : les autres membres doivent (re)donner leur accord. */
  async proposerOrdre(
    groupeId: number,
    createurId: number,
    ordre: number[],
  ): Promise<DetailGroupe> {
    return this.groupeRepo.manager.transaction(async (manager) => {
      const { groupe, adhesions } = await this.verrouillerCreateur(
        manager,
        groupeId,
        createurId,
      );
      verifierOrdreChoisi(groupe);
      if (compterMains(adhesions) !== groupe.nombreMains) {
        throw new ConflictException(
          'L’ordre se choisit quand toutes les mains sont prises.',
        );
      }
      if (!estOrdreComplet(ordre, mainsDe(adhesions))) {
        throw new BadRequestException(
          'L’ordre doit contenir chaque membre autant de fois qu’il a de mains.',
        );
      }
      await this.oublierOrdre(manager, groupeId);
      await manager
        .getRepository(Groupe)
        .update(groupeId, { ordrePropose: ordre });
      await this.marquerOrdreAccepte(manager, adhesions, createurId);
      await notifierGroupe(
        manager,
        groupeId,
        adhesions
          .filter((a) => a.membre.id !== createurId)
          .map((a) => ({
            membreId: a.membre.id,
            type: TypeNotification.RAPPEL_PAIEMENT,
            message: `Groupe « ${groupe.nom} » : l’ordre des tours est décidé. Regarde ton tour et accepte-le.`,
          })),
      );
      return this.detail(groupeId, createurId, manager);
    });
  }

  async accepterOrdre(
    groupeId: number,
    membreId: number,
    ordreVu: number[],
  ): Promise<DetailGroupe> {
    return this.groupeRepo.manager.transaction(async (manager) => {
      const { groupe, adhesions } = await this.verrouillerEnFormation(
        manager,
        groupeId,
        membreId,
      );
      verifierOrdreChoisi(groupe);
      if (
        !groupe.ordrePropose ||
        groupe.ordrePropose.join(',') !== ordreVu.join(',')
      ) {
        throw new ConflictException(
          'L’ordre a changé. Regarde le nouvel ordre avant d’accepter.',
        );
      }
      const restants = adhesions.filter((a) => a.ordreAccepteLe === null);
      await this.marquerOrdreAccepte(manager, adhesions, membreId);
      // Dernier accord attendu (le groupe est verrouillé : un seul « dernier »).
      if (restants.length === 1 && restants[0].membre.id === membreId) {
        await notifierGroupe(manager, groupeId, [
          {
            membreId: groupe.createur.id,
            type: TypeNotification.RAPPEL_PAIEMENT,
            message: `Groupe « ${groupe.nom} » : tous les membres ont accepté l’ordre. Tu peux lancer le groupe.`,
          },
        ]);
      }
      return this.detail(groupeId, membreId, manager);
    });
  }

  /**
   * Fige le groupe : tirage au sort (ou ordre accepté), mains, tours et
   * versements attendus.
   */
  async lancer(
    groupeId: number,
    createurId: number,
    nouvelleDate?: string,
  ): Promise<DetailGroupe> {
    return this.groupeRepo.manager.transaction(async (manager) => {
      const { groupe, adhesions } = await this.verrouillerCreateur(
        manager,
        groupeId,
        createurId,
      );
      const blocage = blocageLancement(groupe, adhesions);
      if (blocage) throw new ConflictException(blocage);
      await this.verifierMembresActifs(manager, adhesions);

      const dateDepart = this.dateAuLancement(groupe, nouvelleDate);
      const ordre =
        groupe.modeOrdre === ModeOrdreGroupe.TIRAGE
          ? melanger(mainsDe(adhesions))
          : groupe.ordrePropose!;
      await this.creerCalendrier(manager, groupe, adhesions, ordre, dateDepart);
      await manager.getRepository(Groupe).update(groupeId, {
        statut: StatutGroupe.LANCE,
        lanceLe: new Date(),
        dateDepart,
      });
      return this.detail(groupeId, createurId, manager);
    });
  }

  /**
   * Date de départ prévue. Elle ne change que si elle est déjà passée : les
   * membres sont entrés dans le groupe en la connaissant.
   */
  private dateAuLancement(groupe: Groupe, nouvelleDate?: string): string {
    const aujourdhui = dateLocaleISO(groupe.pays.fuseau);
    if (groupe.dateDepart >= aujourdhui) {
      if (nouvelleDate && nouvelleDate !== groupe.dateDepart) {
        throw new ConflictException(
          'La date de départ prévue n’est pas passée : elle ne peut pas changer.',
        );
      }
      return groupe.dateDepart;
    }
    if (!nouvelleDate) {
      throw new ConflictException(
        'La date de départ prévue est passée : choisis une nouvelle date.',
      );
    }
    verifierDateDepart(nouvelleDate, aujourdhui);
    return nouvelleDate;
  }

  private async creerCalendrier(
    manager: EntityManager,
    groupe: Groupe,
    adhesions: AdhesionGroupe[],
    ordre: number[],
    dateDepart: string,
  ): Promise<void> {
    const parMembre = new Map(adhesions.map((a) => [a.membre.id, a]));
    const mains = await manager.getRepository(MainGroupe).save(
      ordre.map((membreId, i) => ({
        groupe: { id: groupe.id },
        adhesion: { id: parMembre.get(membreId)!.id },
        rang: i + 1,
      })),
    );
    const tours = await manager.getRepository(TourGroupe).save(
      mains.map((main) => ({
        groupe: { id: groupe.id },
        numero: main.rang,
        dateEcheance: dateDuTour(dateDepart, groupe.rythme, main.rang),
        beneficiaire: { id: main.id },
      })),
    );
    // Une seule requête : jusqu'à (nombre de mains)² lignes.
    await manager.getRepository(EcheanceGroupe).insert(
      tours.flatMap((tour) =>
        mains.map((main) => ({
          tour: { id: tour.id },
          main: { id: main.id },
          montant: groupe.cotisation,
        })),
      ),
    );
  }

  /**
   * Verrou partagé sur les membres : une clôture de compte faite au même moment
   * attend la fin du lancement, puis voit le groupe lancé et échoue.
   */
  private async verifierMembresActifs(
    manager: EntityManager,
    adhesions: AdhesionGroupe[],
  ): Promise<void> {
    const membres = await manager
      .getRepository(Membre)
      .createQueryBuilder('m')
      .setLock('pessimistic_read')
      .where('m.id IN (:...ids)', { ids: adhesions.map((a) => a.membre.id) })
      .orderBy('m.id')
      .getMany();
    const inactif = membres.find((m) => m.statut !== StatutMembre.ACTIF);
    if (inactif) {
      throw new ConflictException(
        `Le compte de ${inactif.nom} n’est pas actif : retire ce membre avant de lancer le groupe.`,
      );
    }
  }

  // ───────────── Accès aux données ─────────────

  private async trouverParCode(
    manager: EntityManager,
    code: string,
  ): Promise<Groupe> {
    const groupe = await manager.getRepository(Groupe).findOneBy({
      codeInvitation: normaliserCodeInvitation(code),
      statut: StatutGroupe.EN_FORMATION,
    });
    if (!groupe) {
      throw new NotFoundException(
        'Aucun groupe ouvert avec ce code. Vérifie le code auprès de la personne qui t’invite.',
      );
    }
    return groupe;
  }

  /** Aussi utilisé par `GroupeAdminService`, comme `resumer` et `lireTours`. */
  async charger(manager: EntityManager, groupeId: number): Promise<Groupe> {
    const groupe = await manager.getRepository(Groupe).findOne({
      where: { id: groupeId },
      relations: { createur: true, pays: true, adhesions: { membre: true } },
    });
    if (!groupe) throw new NotFoundException('Groupe introuvable.');
    return groupe;
  }

  /**
   * Verrouille le groupe puis le relit : ce qui est lu ici ne change plus
   * jusqu'à la fin de la transaction. `membreId` : doit faire partie du groupe.
   */
  private async verrouillerEnFormation(
    manager: EntityManager,
    groupeId: number,
    membreId?: number,
  ): Promise<{ groupe: Groupe; adhesions: AdhesionGroupe[] }> {
    await manager
      .getRepository(Groupe)
      .createQueryBuilder('g')
      .setLock('pessimistic_write')
      .where('g.id = :groupeId', { groupeId })
      .getOne();
    const groupe = await this.charger(manager, groupeId);
    const adhesions = enCours(groupe);
    if (
      membreId !== undefined &&
      !adhesions.some((a) => a.membre.id === membreId)
    ) {
      throw new NotFoundException('Groupe introuvable.');
    }
    if (groupe.statut !== StatutGroupe.EN_FORMATION) {
      throw new ConflictException(
        estDemarre(groupe)
          ? 'Ce groupe est déjà lancé : il ne peut plus changer.'
          : 'Ce groupe a été annulé.',
      );
    }
    return { groupe, adhesions };
  }

  private async verrouillerCreateur(
    manager: EntityManager,
    groupeId: number,
    createurId: number,
  ): Promise<{ groupe: Groupe; adhesions: AdhesionGroupe[] }> {
    const resultat = await this.verrouillerEnFormation(
      manager,
      groupeId,
      createurId,
    );
    if (resultat.groupe.createur.id !== createurId) {
      throw new ForbiddenException(
        'Seule la personne qui a créé le groupe peut faire cela.',
      );
    }
    return resultat;
  }

  private async ajouterAdhesion(
    manager: EntityManager,
    groupeId: number,
    membreId: number,
    dto: { mesMains: number; versionRegles: string },
  ): Promise<void> {
    await manager.getRepository(AdhesionGroupe).insert({
      groupe: { id: groupeId },
      membre: { id: membreId },
      nombreMains: dto.mesMains,
      versionRegles: dto.versionRegles,
    });
  }

  private async sortir(
    manager: EntityManager,
    groupeId: number,
    adhesions: AdhesionGroupe[],
    membreId: number,
  ): Promise<void> {
    const adhesion = adhesions.find((a) => a.membre.id === membreId);
    if (!adhesion) {
      throw new NotFoundException('Ce membre ne fait pas partie du groupe.');
    }
    await manager
      .getRepository(AdhesionGroupe)
      .update(adhesion.id, { quitteLe: new Date() });
    await this.oublierOrdre(manager, groupeId);
  }

  /** Efface l'ordre proposé et tous les accords donnés. */
  private async oublierOrdre(
    manager: EntityManager,
    groupeId: number,
  ): Promise<void> {
    await manager
      .getRepository(Groupe)
      .update(groupeId, { ordrePropose: null });
    await manager
      .getRepository(AdhesionGroupe)
      .update({ groupe: { id: groupeId } }, { ordreAccepteLe: null });
  }

  private async marquerOrdreAccepte(
    manager: EntityManager,
    adhesions: AdhesionGroupe[],
    membreId: number,
  ): Promise<void> {
    const adhesion = adhesions.find((a) => a.membre.id === membreId)!;
    await manager
      .getRepository(AdhesionGroupe)
      .update(adhesion.id, { ordreAccepteLe: new Date() });
  }

  // ───────────── Affichage ─────────────

  async lireTours(
    manager: EntityManager,
    groupe: Groupe,
    adhesions: AdhesionGroupe[],
    echeances: EcheanceLue[] | null,
  ): Promise<TourAffiche[] | null> {
    const noms = new Map(adhesions.map((a) => [a.membre.id, a.membre.nom]));
    if (echeances) {
      const tours = await manager.getRepository(TourGroupe).find({
        where: { groupe: { id: groupe.id } },
        relations: { beneficiaire: { adhesion: { membre: true } } },
        order: { numero: 'ASC' },
      });
      return tours.map((t) => ({
        numero: t.numero,
        date: t.dateEcheance,
        membreId: t.beneficiaire.adhesion.membre.id,
        nom: t.beneficiaire.adhesion.membre.nom,
        argent: argentDuTour(
          t,
          echeances.filter((e) => e.tourId === t.id),
          noms,
        ),
      }));
    }
    if (!groupe.ordrePropose) return null;
    return groupe.ordrePropose.map((membreId, i) => ({
      numero: i + 1,
      date: dateDuTour(groupe.dateDepart, groupe.rythme, i + 1),
      membreId,
      nom: noms.get(membreId) ?? '',
      argent: null,
    }));
  }

  private async monArgent(
    manager: EntityManager,
    groupeId: number,
    membreId: number,
    echeances: EcheanceLue[],
    /** Membres que je peux aider ; null si je ne suis pas le créateur. */
    autresMembres: number[] | null,
  ): Promise<MonArgentGroupe> {
    const [solde, enAttente] = await Promise.all([
      soldeDansGroupe(manager, groupeId, membreId),
      manager.getRepository(Transaction).find({
        where: {
          membre: { id: membreId },
          groupe: { id: groupeId },
          type: TypeTransaction.DEPOT,
          statut: StatutTransaction.EN_ATTENTE,
        },
      }),
    ]);
    const enPaiement = new Set(
      enAttente.flatMap((t) => t.echeancesCibles ?? []),
    );
    return {
      ...solde,
      mesRetards: dettesDe(echeances, membreId).reduce(
        (s, e) => s + resteAPayer(e),
        0,
      ),
      mesVersements: grouperParTour(
        echeances.filter((e) => e.debiteurId === membreId && estAttendue(e)),
        enPaiement,
      ),
      aPayerPourAutrui: autresMembres
        ? autresMembres
            .map((id) => ({
              membreId: id,
              versements: grouperParTour(
                payablesPourAutrui(echeances, id),
                enPaiement,
              ),
            }))
            .filter((m) => m.versements.length > 0)
        : null,
    };
  }

  resumer(groupe: Groupe): ResumeGroupe {
    const mainsPrises = compterMains(enCours(groupe));
    const cagnotte = groupe.cotisation * groupe.nombreMains;
    return {
      id: groupe.id,
      nom: groupe.nom,
      statut: groupe.statut,
      cotisation: groupe.cotisation,
      nombreMains: groupe.nombreMains,
      mainsPrises,
      mainsRestantes: groupe.nombreMains - mainsPrises,
      maxMainsParPersonne: groupe.maxMainsParPersonne,
      cagnotte,
      tauxCommission: groupe.tauxCommission,
      commissionParTour: calculerCommission(cagnotte, groupe.tauxCommission),
      rythme: groupe.rythme,
      modeOrdre: groupe.modeOrdre,
      dateDepart: groupe.dateDepart,
      dateDernierTour: dateDuTour(
        groupe.dateDepart,
        groupe.rythme,
        groupe.nombreMains,
      ),
      createur: { id: groupe.createur.id, nom: groupe.createur.nom },
    };
  }

  private versMonGroupe(groupe: Groupe, membreId: number): MonGroupe {
    const mesMains =
      enCours(groupe).find((a) => a.membre.id === membreId)?.nombreMains ?? 0;
    return {
      ...this.resumer(groupe),
      estCreateur: groupe.createur.id === membreId,
      mesMains,
      monVersementParTour: mesMains * groupe.cotisation,
    };
  }
}

/**
 * Crée avec un code tiré au hasard. La base refuse un code déjà pris : tout est
 * annulé, puis recommencé avec un autre.
 */
async function avecCodeLibre<T>(
  creer: (codeInvitation: string) => Promise<T>,
): Promise<T> {
  for (let essai = 1; ; essai += 1) {
    try {
      return await creer(genererCodeInvitation());
    } catch (erreur) {
      if (essai === ESSAIS_CODE_MAX || !estCodeDejaPris(erreur)) throw erreur;
    }
  }
}

function estCodeDejaPris(erreur: unknown): boolean {
  if (!(erreur instanceof QueryFailedError)) return false;
  const { code, constraint } = erreur.driverError as {
    code?: string;
    constraint?: string;
  };
  return code === '23505' && constraint === 'UQ_groupes_code_invitation';
}

/** Reste à payer par tour, dans l'ordre des tours. */
function grouperParTour(
  echeances: EcheanceLue[],
  enPaiement: Set<number>,
): VersementAFaire[] {
  const parTour = new Map<number, VersementAFaire>();
  for (const e of echeances) {
    const ligne = parTour.get(e.numeroTour) ?? {
      numero: e.numeroTour,
      date: e.dateEcheance,
      reste: 0,
      enRetard: e.tourCloture,
      enAttente: false,
    };
    ligne.reste += resteAPayer(e);
    ligne.enAttente ||= enPaiement.has(e.id);
    parTour.set(e.numeroTour, ligne);
  }
  return [...parTour.values()];
}

/** Lancé, ou tous ses tours déjà passés. */
export function estDemarre(groupe: Groupe): boolean {
  return (
    groupe.statut === StatutGroupe.LANCE ||
    groupe.statut === StatutGroupe.TERMINE
  );
}

function argentDuTour(
  tour: TourGroupe,
  echeances: EcheanceLue[],
  noms: Map<number, string>,
): TourAffiche['argent'] {
  return {
    statut: tour.statut,
    recu: echeances.reduce((s, e) => s + e.montantPaye, 0),
    commission: tour.commission,
    impayes: [...sommeParMembre(echeances)].map(([membreId, reste]) => ({
      membreId,
      nom: noms.get(membreId) ?? '',
      reste,
    })),
    payesParAutrui: [
      ...new Map(
        echeances
          .filter((e) => e.payeParId !== null)
          .map((e) => [e.debiteurId, e.payeParId!]),
      ),
    ].map(([membreId, payeParId]) => ({
      membreId,
      nom: noms.get(membreId) ?? '',
      payePar: noms.get(payeParId) ?? '',
    })),
  };
}

/** Dernier titre de fiabilité calculé la nuit, par membre. */
async function lireNiveaux(
  manager: EntityManager,
  membreIds: number[],
): Promise<Map<number, NiveauScore>> {
  const lignes = await manager.query<
    { membreId: number; niveau: NiveauScore }[]
  >(
    `SELECT DISTINCT ON (membre_id) membre_id AS "membreId", niveau
       FROM scores_fiabilite
      WHERE membre_id = ANY($1)
      ORDER BY membre_id, date DESC`,
    [membreIds],
  );
  return new Map(lignes.map((l) => [l.membreId, l.niveau]));
}

/** Membre inscrit aujourd'hui : pas encore de calcul de nuit. */
function niveauDe(
  niveaux: Map<number, NiveauScore>,
  membreId: number,
): NiveauScore {
  return niveaux.get(membreId) ?? 'en_construction';
}

function listerChoixMains(maximum: number, cotisation: number) {
  return Array.from({ length: Math.max(0, maximum) }, (_, i) => ({
    nombreMains: i + 1,
    versementParTour: (i + 1) * cotisation,
  }));
}

/** Adhésions en cours, dans l'ordre d'arrivée. */
export function enCours(groupe: Groupe): AdhesionGroupe[] {
  return groupe.adhesions
    .filter((a) => a.quitteLe === null)
    .sort((a, b) => a.id - b.id);
}

function compterMains(adhesions: AdhesionGroupe[]): number {
  return adhesions.reduce((total, a) => total + a.nombreMains, 0);
}

function mainsDe(adhesions: AdhesionGroupe[]): number[] {
  return listerMains(
    adhesions.map((a) => ({
      membreId: a.membre.id,
      nombreMains: a.nombreMains,
    })),
  );
}

function blocageLancement(
  groupe: Groupe,
  adhesions: AdhesionGroupe[],
): string | null {
  const restantes = groupe.nombreMains - compterMains(adhesions);
  if (restantes > 0) return `Il reste ${restantes} main(s) à prendre.`;
  if (groupe.modeOrdre === ModeOrdreGroupe.TIRAGE) return null;
  if (!groupe.ordrePropose) return 'L’ordre des tours n’est pas encore choisi.';
  const attendus = adhesions.filter((a) => a.ordreAccepteLe === null).length;
  return attendus > 0
    ? `${attendus} membre(s) n’ont pas encore accepté l’ordre.`
    : null;
}

function verifierVersionRegles(version: string): void {
  if (version !== REGLES_GROUPE.version) {
    throw new BadRequestException(
      'Les règles des groupes ont changé : relis-les avant de continuer.',
    );
  }
}

function verifierNombreMains(mains: number, maximum: number): void {
  if (mains > maximum) {
    throw new BadRequestException(
      `Dans ce groupe, une personne peut prendre ${maximum} main(s) au plus.`,
    );
  }
}

function verifierPays(groupe: Groupe, codePays: string): void {
  if (groupe.codePays !== codePays) {
    throw new ForbiddenException(
      'Ce groupe est réservé aux membres d’un autre pays.',
    );
  }
}

function verifierOrdreChoisi(groupe: Groupe): void {
  if (groupe.modeOrdre !== ModeOrdreGroupe.CHOISI) {
    throw new ConflictException(
      'Dans ce groupe, l’ordre est tiré au sort au lancement.',
    );
  }
}

function verifierDateDepart(date: string, aujourdhui: string): void {
  const { annee, mois, jour } = decomposerISO(date);
  if (
    mois < 0 ||
    mois > 11 ||
    jour < 1 ||
    jour > nombreJoursMois(annee, mois)
  ) {
    throw new BadRequestException('Cette date n’existe pas.');
  }
  if (
    date < aujourdhui ||
    date > ajouterJours(aujourdhui, DELAI_DEPART_MAX_JOURS)
  ) {
    throw new BadRequestException(
      `La date de départ doit être entre aujourd’hui et dans ${DELAI_DEPART_MAX_JOURS} jours.`,
    );
  }
}
