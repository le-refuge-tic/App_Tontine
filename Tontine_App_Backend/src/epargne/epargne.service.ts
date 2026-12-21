import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { Epargne } from './entities/epargne.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import {
  avecVerrouMembre,
  depotDeLaCle,
  marquerEchoue,
  rattacherFedapay,
} from '../transaction/creation-depot.util';
import { Membre } from '../membre/entities/membre.entity';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { FedapayConfig } from '../config/configuration';
import { calculerFrais } from '../depot/depot.service';
import { calculerRetraitAvecRetenue } from '../common/utils/retrait.util';
import {
  StatutEpargne,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { construireUrlCallback } from '../common/utils/retour-paiement.util';
import { AvecPaiementDto } from '../common/dto/paiement-depot.dto';
import {
  erreurLancementPaiement,
  lancerPaiement,
  PaiementDirect,
  preparerPaiementDirect,
} from '../fedapay/paiement-direct';
import { PaysService } from '../pays/pays.service';
import { PlafondRetraitKycService } from '../kyc/plafond-retrait-kyc.service';
import { CreateEpargneDto } from './dto/create-epargne.dto';
import { AjouterDepotEpargneDto } from './dto/ajouter-depot-epargne.dto';
import { UpdateEpargneDto } from './dto/update-epargne.dto';

/**
 * Calcule la progression vers l'objectif, en entier de 0 à 100 (arrondi à
 * l'inférieur, plafonné à 100).
 *
 * Exemple : montant=750, objectif=1000 → 75.
 *           montant=1200, objectif=1000 → 100 (plafond).
 */
export function calculerProgressionPourcent(
  montant: number,
  objectif: number,
): number {
  if (objectif <= 0) return 0;
  return Math.min(100, Math.floor((montant * 100) / objectif));
}

/**
 * Détermine si l'objectif est atteint au sens du règlement de retrait.
 *
 * L'objectif est considéré atteint si :
 * - `objectifAtteintLe` est non null (atteint lors d'un dépôt passé), OU
 * - `montant >= objectifMontant` au moment de l'appel.
 *
 * Cette vérification double garantit que l'objectif reste acquis même si le
 * solde est retombé sous l'objectif après un retrait partiel.
 *
 * TODO(decision) : retrait partiel qui ramène le solde sous l'objectif →
 *   l'objectif reste acquis (choix actuel). Faut-il le réviser ?
 */
export function objectifEstAtteint(
  montant: number,
  objectifMontant: number,
  objectifAtteintLe: Date | null,
): boolean {
  return objectifAtteintLe != null || montant >= objectifMontant;
}

/** Aperçu d'un retrait d'un montant donné (`GET /epargnes/:id/apercu-retrait`). */
export interface ApercuRetraitEpargne {
  /** Montant demandé (le solde entier si `total`). */
  montant: number;
  /** Taux en pourcentage (ex. 2.75), lu dans ParametreSysteme. */
  tauxApplicable: number;
  objectifAtteint: boolean;
  retenue: number;
  frais: number;
  /** Net estimé (jamais négatif dans l'aperçu). */
  netEstime: number;
  /** Faux si le retrait serait refusé (net ≤ 0). */
  estRealisable: boolean;
}

/** Aperçu indicatif du retrait total de l'épargne si l'on retirait maintenant. */
export interface ApercuEpargne {
  /** Montant retenu (pénalité ou retenue) sur un retrait total immédiat. */
  penaliteSiRetraitMaintenant: number;
  /** Taux applicable : 5 % si objectif non atteint, 2,75 % si atteint. */
  tauxApplicable: number;
  /** Montant net estimé versé au membre (après retenue et frais). */
  netEstime: number;
  /** Vrai si l'objectif est atteint (objectifAtteintLe non null ou montant ≥ objectif). */
  objectifAtteint: boolean;
  /** Montant restant à épargner pour atteindre l'objectif (max 0). */
  resteAAtteindre: number;
}

/** Vue d'une épargne renvoyée à l'API (sans la relation `membre`). */
export interface EpargneVue {
  id: number;
  montant: number;
  /** Toujours null depuis le prompt 7b (plus de date de fin). */
  dateEcheance: string | null;
  statut: StatutEpargne;
  /** Nom du projet d'épargne (2 à 100 caractères). */
  nom: string;
  /** Montant cible (FCFA, > 0). Obligatoire depuis le prompt 7b. */
  objectifMontant: number;
  /**
   * Date à laquelle l'objectif a été atteint pour la première fois.
   * Null tant que l'objectif n'est pas atteint. Ne se vide jamais.
   */
  objectifAtteintLe: Date | null;
  /**
   * Progression en pourcentage (entier entre 0 et 100, arrondi à l'inférieur,
   * plafonné à 100).
   *
   * TODO(decision) : comment afficher la progression lorsque le montant dépasse
   *   l'objectif ? Actuellement plafonné à 100.
   */
  progressionPourcent: number;
  apercu: ApercuEpargne;
}

export interface ResultatCreationEpargne {
  epargne: EpargneVue;
  transaction: Transaction;
  /** Null si une transaction en attente identique a été réutilisée. */
  urlPaiement: string | null;
}

export interface ResultatDepotEpargne {
  transaction: Transaction;
  urlPaiement: string | null;
}

/** Taux métier lus dans ParametreSysteme (avec valeurs par défaut). */
interface TauxEpargne {
  penalite: number;
  retenue: number;
  fraisRetraitPct: number;
}

@Injectable()
export class EpargneService {
  private readonly logger = new Logger(EpargneService.name);

  constructor(
    @InjectRepository(Epargne)
    private readonly epargneRepo: Repository<Epargne>,
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly parametres: ParametreSystemeService,
    private readonly config: ConfigService,
    private readonly paysService: PaysService,
    private readonly plafondKyc: PlafondRetraitKycService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────
  //  Lecture
  // ─────────────────────────────────────────────────────────────────────────

  async findAll(membreId: number): Promise<EpargneVue[]> {
    const epargnes = await this.epargneRepo.find({
      where: { membre: { id: membreId } },
      order: { id: 'DESC' },
    });
    const taux = await this.lireTaux();
    return epargnes.map((e) => this.versVue(e, taux));
  }

  async findOne(id: number, membreId: number): Promise<EpargneVue> {
    const epargne = await this.epargneRepo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!epargne || epargne.membre.id !== membreId) {
      throw new NotFoundException(`Épargne introuvable : ${id}.`);
    }
    const taux = await this.lireTaux();
    return this.versVue(epargne, taux);
  }

  /**
   * Aperçu d'un retrait (partiel ou total) sans rien écrire ni consommer de
   * jeton. Mêmes règles que `RetraitEpargneService.creer` : 404 si l'épargne
   * n'est pas au membre, 422 si inactive, solde nul ou montant > solde.
   */
  async apercuRetrait(
    id: number,
    membreId: number,
    demande: { montant?: number; total?: boolean },
  ): Promise<ApercuRetraitEpargne> {
    const aMontant = demande.montant !== undefined;
    const aTotal = demande.total === true;
    if (aMontant === aTotal) {
      throw new BadRequestException(
        'Fournissez `montant` (entier positif) ou `total=true`, pas les deux.',
      );
    }
    const epargne = await this.epargneRepo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!epargne || epargne.membre.id !== membreId) {
      throw new NotFoundException(`Épargne introuvable : ${id}.`);
    }
    if (epargne.statut !== StatutEpargne.ACTIVE) {
      throw new UnprocessableEntityException(
        "Cette épargne n'est plus active.",
      );
    }
    const montant = aTotal ? epargne.montant : demande.montant!;
    if (montant <= 0) {
      throw new UnprocessableEntityException(
        'Le solde de cette épargne est nul.',
      );
    }
    if (montant > epargne.montant) {
      throw new UnprocessableEntityException(
        "Montant supérieur au solde de l'épargne.",
      );
    }
    // Même plafond sans KYC que le retrait réel (403 KYC_REQUIS).
    await this.plafondKyc.verifier(this.epargneRepo.manager, membreId, montant);

    const taux = await this.lireTaux();
    const atteint = objectifEstAtteint(
      epargne.montant,
      epargne.objectifMontant,
      epargne.objectifAtteintLe ?? null,
    );
    const tauxApplicable = atteint ? taux.retenue : taux.penalite;
    const calcul = calculerRetraitAvecRetenue(
      montant,
      tauxApplicable,
      taux.fraisRetraitPct,
    );
    return {
      montant,
      tauxApplicable,
      objectifAtteint: atteint,
      retenue: calcul.retenue,
      frais: calcul.frais,
      netEstime: Math.max(0, calcul.net),
      estRealisable: calcul.net > 0,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Création + dépôt initial
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Crée une épargne (statut actif, montant 0) et initie le dépôt initial
   * FedaPay en un seul geste. Renvoie `{ epargne, transaction, urlPaiement }`.
   *
   * - `dateEcheance` du DTO est ignorée silencieusement (plus de date de fin).
   * - `objectifMontant` est obligatoire (validé par le DTO : entier ≥ 1).
   */
  async creer(
    membreId: number,
    dto: CreateEpargneDto,
  ): Promise<ResultatCreationEpargne> {
    // 1. Validations.
    const minimale = await this.lireMinimale();
    if (dto.montantInitial < minimale) {
      const { symboleDevise } = await this.paysService.duMembre(membreId);
      throw new BadRequestException(
        `Le montant initial doit être d'au moins ${minimale} ${symboleDevise}.`,
      );
    }
    // dateEcheance ignorée silencieusement (plus de règle « date dans le futur »).

    // 2. Frais (ajoutés au montant, comme la cotisation).
    const pourcentageFrais = await this.lireFraisDepot();
    const frais = calculerFrais(dto.montantInitial, pourcentageFrais);
    const montantTotal = dto.montantInitial + frais;

    // Moyen et numéro vérifiés avant de créer le projet.
    const paiement = await this.preparerPaiement(membreId, dto);

    // 3. Sous le verrou du membre : réutiliser le dépôt de même clé ou en
    //    attente identique (même montant total + même objectif, < 10 min), sinon
    //    créer le projet (montant 0, actif) et sa transaction ensemble.
    const reference = await this.nouvelleReference(membreId);
    const { tx, epargne, existant } = await avecVerrouMembre(
      this.txRepo,
      membreId,
      async (manager) => {
        const repo = manager.getRepository(Transaction);
        const memeCle = await depotDeLaCle(repo, membreId, dto.cleIdempotence);
        const trouve = memeCle?.epargne
          ? { tx: memeCle, epargne: memeCle.epargne }
          : await this.chercherDoublonCreation(
              repo,
              membreId,
              montantTotal,
              dto.objectifMontant,
            );
        if (trouve) return { ...trouve, existant: true };

        const epargneRepo = manager.getRepository(Epargne);
        const epargne = await epargneRepo.save(
          epargneRepo.create({
            montant: 0,
            dateEcheance: null,
            statut: StatutEpargne.ACTIVE,
            nom: dto.nom,
            objectifMontant: dto.objectifMontant,
            objectifAtteintLe: null,
            membre: { id: membreId },
          }),
        );
        const tx = await this.enregistrerDepot(
          repo,
          membreId,
          epargne.id,
          montantTotal,
          frais,
          reference,
          paiement,
          dto.cleIdempotence,
        );
        return { tx, epargne, existant: false };
      },
    );

    const taux = await this.lireTaux();
    if (existant) {
      return {
        epargne: this.versVue(epargne, taux),
        transaction: tx,
        urlPaiement: null,
      };
    }

    // 4. Lancer le paiement. Impossible : le projet existe quand même, à 0. On le
    //    renvoie avec sa transaction `echoue`, pour que le membre redépose sur
    //    ce projet au lieu d'en créer un deuxième.
    const { transaction, urlPaiement } = await this.lancerDepot(
      membreId,
      tx,
      paiement,
      dto.urlRetour,
    );
    return {
      epargne: this.versVue({ ...epargne, montant: 0 }, taux),
      transaction,
      urlPaiement,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Modification du nom et de l'objectif (PATCH /epargnes/:id)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Modifie le nom et/ou l'objectif d'une épargne ACTIVE appartenant au
   * membre.
   *
   * - 404 si l'épargne est introuvable ou n'appartient pas au membre.
   * - 409 si l'épargne n'est pas active.
   * - 409 si l'on tente de modifier l'objectif alors qu'un dépôt a déjà réussi
   *   (montant > 0 ou objectifAtteintLe non null) : message clair.
   *
   * Le nom reste toujours modifiable tant que l'épargne est active.
   *
   * TODO(decision) : autoriser une hausse de l'objectif après dépôt ?
   */
  async modifier(
    membreId: number,
    epargneId: number,
    dto: UpdateEpargneDto,
  ): Promise<EpargneVue> {
    const epargne = await this.epargneRepo.findOne({
      where: { id: epargneId },
      relations: { membre: true },
    });
    if (!epargne || epargne.membre.id !== membreId) {
      throw new NotFoundException(`Épargne introuvable : ${epargneId}.`);
    }
    if (epargne.statut !== StatutEpargne.ACTIVE) {
      throw new ConflictException(
        "Cette épargne n'est plus active : impossible de la modifier.",
      );
    }

    // L'objectif n'est modifiable que si aucun dépôt n'a encore réussi.
    // Condition : montant = 0 ET objectifAtteintLe null.
    if (dto.objectifMontant !== undefined) {
      const depotDejaReussi =
        epargne.montant > 0 || epargne.objectifAtteintLe != null;
      if (depotDejaReussi) {
        throw new ConflictException(
          "L'objectif ne peut plus être modifié : un dépôt a déjà été confirmé sur ce projet.",
        );
      }
      epargne.objectifMontant = dto.objectifMontant;
    }

    if (dto.nom !== undefined) {
      epargne.nom = dto.nom;
    }

    const saved = await this.epargneRepo.save(epargne);
    const taux = await this.lireTaux();
    return this.versVue(saved, taux);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Dépôt additionnel
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Ajoute de l'argent à une épargne active via un dépôt FedaPay.
   */
  async ajouterDepot(
    membreId: number,
    epargneId: number,
    dto: AjouterDepotEpargneDto,
  ): Promise<ResultatDepotEpargne> {
    const epargne = await this.epargneRepo.findOne({
      where: { id: epargneId },
      relations: { membre: true },
    });
    if (!epargne || epargne.membre.id !== membreId) {
      throw new NotFoundException(`Épargne introuvable : ${epargneId}.`);
    }
    if (epargne.statut !== StatutEpargne.ACTIVE) {
      throw new UnprocessableEntityException(
        "Cette épargne n'est plus active.",
      );
    }

    const minimale = await this.lireMinimale();
    if (dto.montant < minimale) {
      const { symboleDevise } = await this.paysService.duMembre(membreId);
      throw new BadRequestException(
        `Le montant doit être d'au moins ${minimale} ${symboleDevise}.`,
      );
    }

    const pourcentageFrais = await this.lireFraisDepot();
    const frais = calculerFrais(dto.montant, pourcentageFrais);
    const montantTotal = dto.montant + frais;

    const paiement = await this.preparerPaiement(membreId, dto);
    const reference = await this.nouvelleReference(membreId);

    // Sous le verrou du membre : même clé, ou même épargne + même montant total
    // en attente < 10 min → dépôt réutilisé.
    const { tx, existant } = await avecVerrouMembre(
      this.txRepo,
      membreId,
      async (manager) => {
        const repo = manager.getRepository(Transaction);
        const trouve =
          (await depotDeLaCle(repo, membreId, dto.cleIdempotence)) ??
          (await this.chercherDoublonDepot(
            repo,
            membreId,
            epargneId,
            montantTotal,
          ));
        if (trouve) return { tx: trouve, existant: true };
        const tx = await this.enregistrerDepot(
          repo,
          membreId,
          epargneId,
          montantTotal,
          frais,
          reference,
          paiement,
          dto.cleIdempotence,
        );
        return { tx, existant: false };
      },
    );
    if (existant) return { transaction: tx, urlPaiement: null };

    const { erreur, ...resultat } = await this.lancerDepot(
      membreId,
      tx,
      paiement,
      dto.urlRetour,
    );
    if (erreur) throw erreur;
    return resultat;
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Helpers privés
  // ─────────────────────────────────────────────────────────────────────────

  /** Moyen et numéro choisis par le membre (null = page FedaPay). */
  private async preparerPaiement(
    membreId: number,
    dto: AvecPaiementDto,
  ): Promise<PaiementDirect | null> {
    const membre = await this.membreRepo.findOneBy({ id: membreId });
    if (!membre) {
      throw new BadRequestException('Membre introuvable.');
    }
    return preparerPaiementDirect(
      dto,
      await this.paysService.duMembre(membreId),
      membre.phone,
      this.paysService,
      this.config.get<FedapayConfig>('fedapay')?.env === 'sandbox',
    );
  }

  private async nouvelleReference(membreId: number): Promise<string> {
    const pays = await this.paysService.duMembre(membreId);
    const dateStr = dateLocaleISO(pays.fuseau).replace(/-/g, '');
    return `TX-${membreId}-${dateStr}-${randomUUID().slice(0, 8)}`;
  }

  /** Enregistre un dépôt d'épargne en attente (sous le verrou du membre). */
  private enregistrerDepot(
    repo: Repository<Transaction>,
    membreId: number,
    epargneId: number,
    montantTotal: number,
    fraisFedapay: number,
    referenceUnique: string,
    paiement: PaiementDirect | null,
    cle: string | undefined,
  ): Promise<Transaction> {
    return repo.save(
      repo.create({
        type: TypeTransaction.DEPOT,
        montant: montantTotal,
        fraisFedapay,
        referenceUnique,
        idFedapay: null,
        statut: StatutTransaction.EN_ATTENTE,
        cleIdempotence: cle ?? null,
        joursCibles: null,
        epargne: { id: epargneId },
        membre: { id: membreId },
        moyenPaiement: paiement ? { id: paiement.moyen.id } : null,
      }),
    );
  }

  /**
   * Crée chez FedaPay un dépôt déjà enregistré, puis envoie la demande sur le
   * téléphone ou génère le lien de paiement.
   */
  private async lancerDepot(
    membreId: number,
    savedTx: Transaction,
    paiement: PaiementDirect | null,
    urlRetour?: string,
  ): Promise<ResultatDepotEpargne & { erreur?: HttpException }> {
    const membre = await this.membreRepo.findOneBy({ id: membreId });
    if (!membre) {
      throw new BadRequestException('Membre introuvable.');
    }
    const pays = await this.paysService.duMembre(membreId);

    const appPublicUrl =
      this.config.get<FedapayConfig>('fedapay')?.appPublicUrl ?? '';
    const callbackUrl = construireUrlCallback(appPublicUrl, urlRetour);

    let idFedapay: string;
    try {
      const resultat = await this.fedapayClient.creerTransaction({
        description: 'Dépôt épargne Le Refuge',
        montant: savedTx.montant,
        callbackUrl,
        client: { nom: membre.nom, phone: membre.phone, pays },
      });
      idFedapay = resultat.idFedapay;
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerTransaction (épargne) pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, savedTx);
      throw new ServiceUnavailableException(
        'Service de paiement indisponible.',
      );
    }

    if (!(await rattacherFedapay(this.txRepo, savedTx, idFedapay))) {
      return { transaction: savedTx, urlPaiement: null };
    }

    this.logger.log(
      `Dépôt épargne créé : transaction interne id=${savedTx.id}, idFedaPay=${idFedapay}, montant=${savedTx.montant} F`,
    );

    let urlPaiement: string | null;
    try {
      urlPaiement = await lancerPaiement(
        this.fedapayClient,
        idFedapay,
        paiement,
        pays,
      );
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay lancement du paiement (épargne) pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, savedTx);
      return {
        transaction: savedTx,
        urlPaiement: null,
        erreur: erreurLancementPaiement(err),
      };
    }

    return { transaction: savedTx, urlPaiement };
  }

  /** Recherche un dépôt d'épargne en attente identique (création). */
  private async chercherDoublonCreation(
    repo: Repository<Transaction>,
    membreId: number,
    montantTotal: number,
    objectifMontant: number,
  ): Promise<{ tx: Transaction; epargne: Epargne } | null> {
    const dixMinutesAvant = new Date(Date.now() - 10 * 60 * 1000);
    const candidates = await repo.find({
      where: {
        membre: { id: membreId },
        type: TypeTransaction.DEPOT,
        statut: StatutTransaction.EN_ATTENTE,
      },
      relations: { epargne: true },
    });
    for (const tx of candidates) {
      if (
        tx.dateOperation >= dixMinutesAvant &&
        tx.montant === montantTotal &&
        tx.epargne != null &&
        tx.epargne.objectifMontant === objectifMontant
      ) {
        return { tx, epargne: tx.epargne };
      }
    }
    return null;
  }

  /** Recherche un dépôt en attente identique (dépôt additionnel). */
  private async chercherDoublonDepot(
    repo: Repository<Transaction>,
    membreId: number,
    epargneId: number,
    montantTotal: number,
  ): Promise<Transaction | null> {
    const dixMinutesAvant = new Date(Date.now() - 10 * 60 * 1000);
    const candidates = await repo.find({
      where: {
        membre: { id: membreId },
        type: TypeTransaction.DEPOT,
        statut: StatutTransaction.EN_ATTENTE,
        epargne: { id: epargneId },
      },
    });
    for (const tx of candidates) {
      if (tx.dateOperation >= dixMinutesAvant && tx.montant === montantTotal) {
        return tx;
      }
    }
    return null;
  }

  private async lireMinimale(): Promise<number> {
    return this.parametres.getNumber('epargne_minimale').catch(() => 1);
  }

  private async lireFraisDepot(): Promise<number> {
    return this.parametres
      .getNumber('pourcentage_frais_fedapay')
      .catch(() => 0);
  }

  private async lireTaux(): Promise<TauxEpargne> {
    // Pas de repli sur les taux : ils doivent venir de ParametreSysteme.
    const penalite = await this.parametres.getNumber(
      'penalite_epargne_anticipee',
    );
    const retenue = await this.parametres.getNumber('retenue_epargne_echeance');
    const fraisRetraitPct = await this.parametres
      .getNumber('pourcentage_frais_retrait')
      .catch(() => 0);
    return { penalite, retenue, fraisRetraitPct };
  }

  private calculerApercu(epargne: Epargne, taux: TauxEpargne): ApercuEpargne {
    const atteint = objectifEstAtteint(
      epargne.montant,
      epargne.objectifMontant,
      epargne.objectifAtteintLe ?? null,
    );
    const tauxApplicable = atteint ? taux.retenue : taux.penalite;
    const calcul = calculerRetraitAvecRetenue(
      epargne.montant,
      tauxApplicable,
      taux.fraisRetraitPct,
    );
    const resteAAtteindre = Math.max(
      0,
      epargne.objectifMontant - epargne.montant,
    );
    return {
      penaliteSiRetraitMaintenant: calcul.retenue,
      tauxApplicable,
      netEstime: Math.max(0, calcul.net),
      objectifAtteint: atteint,
      resteAAtteindre,
    };
  }

  private versVue(epargne: Epargne, taux: TauxEpargne): EpargneVue {
    return {
      id: epargne.id,
      montant: epargne.montant,
      dateEcheance: epargne.dateEcheance ?? null,
      statut: epargne.statut,
      nom: epargne.nom ?? 'Mon projet',
      objectifMontant: epargne.objectifMontant,
      objectifAtteintLe: epargne.objectifAtteintLe ?? null,
      progressionPourcent: calculerProgressionPourcent(
        epargne.montant,
        epargne.objectifMontant,
      ),
      apercu: this.calculerApercu(epargne, taux),
    };
  }
}
