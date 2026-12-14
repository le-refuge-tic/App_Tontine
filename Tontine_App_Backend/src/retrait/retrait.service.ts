import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Membre } from '../membre/entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { JetonRetraitConsomme } from '../jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { JwtRetraitPayload } from '../auth/interfaces/jwt-payload.interface';
import {
  StatutCycle,
  StatutTransaction,
  TypeEcriture,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { PaysService } from '../pays/pays.service';
import { CreerRetraitDto } from './dto/creer-retrait.dto';
import { calculerFrais } from '../depot/depot.service';
import { Cycle } from '../cycle/entities/cycle.entity';
import {
  calculerRetraitAvecRetenue,
  repartirRetraitCotisation,
} from '../common/utils/retrait.util';
import { estCycleBoucle } from '../common/utils/cycle.util';

export interface ResultatRetrait {
  transaction: Transaction;
}

/** Aperçu d'un retrait de cotisation (`GET /retraits/apercu`). */
export interface ApercuRetraitCotisation {
  montant: number;
  /** Taux en pourcentage (ex. 5 ou 2.75), lu dans ParametreSysteme. */
  tauxApplicable: number;
  /** Vrai si une partie du montant est pénalisée (argent de cycles non bouclés). */
  estAnticipe: boolean;
  /** Dernier jour du cycle en cours (AAAA-MM-JJ), null sans cycle en cours. */
  dateEcheance: string | null;
  /** Vrai si le cycle en cours a ses 31 jours payés (null sans cycle en cours). */
  cycleEnCoursBoucle: boolean | null;
  /** Part du montant venant de cycles bouclés (jamais pénalisée). */
  montantSansPenalite: number;
  /** Part du montant venant de cycles non bouclés, pénalisée. */
  montantPenalise: number;
  retenue: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

@Injectable()
export class RetraitService {
  private readonly logger = new Logger(RetraitService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    @InjectRepository(Portefeuille)
    private readonly portefeuilleRepo: Repository<Portefeuille>,
    @InjectRepository(EcritureComptable)
    private readonly ecritureRepo: Repository<EcritureComptable>,
    @InjectRepository(JetonRetraitConsomme)
    private readonly jetonConsommeRepo: Repository<JetonRetraitConsomme>,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly parametres: ParametreSystemeService,
    private readonly jwtService: JwtService,
    private readonly paysService: PaysService,
  ) {}

  /**
   * Calcule les frais sur un retrait.
   * TODO(decision) : frais déduits du montant envoyé (provisoire).
   * Le membre reçoit `montant - frais`.
   */
  calculerFraisRetrait(montant: number, pourcentage: number): number {
    return calculerFrais(montant, pourcentage);
  }

  /**
   * Vérifie le jeton de retrait JWT (audience `tontine-retrait`) et que le
   * subject correspond au membre demandeur. Retourne le jti pour consommation.
   *
   * Ne consomme PAS le jeton ici : la consommation se fait dans la transaction
   * DB de `creer()` pour que le jeton ne soit marqué consommé que si le retrait
   * est effectivement créé.
   */
  extraireEtVerifierJetonRetrait(
    jetonBrut: string,
    membreId: number,
  ): { jti: string; expireLe: Date } {
    let payload: JwtRetraitPayload & { jti?: string; exp?: number };
    try {
      payload = this.jwtService.verify<
        JwtRetraitPayload & { jti?: string; exp?: number }
      >(jetonBrut, { audience: 'tontine-retrait' });
    } catch {
      throw new UnauthorizedException('Jeton de retrait invalide ou expiré.');
    }
    if (payload.sub !== membreId) {
      throw new UnauthorizedException('Jeton de retrait invalide ou expiré.');
    }
    if (!payload.jti) {
      throw new UnauthorizedException(
        'Jeton de retrait invalide : identifiant manquant.',
      );
    }
    const expireLe = payload.exp
      ? new Date(payload.exp * 1000)
      : new Date(Date.now() + 5 * 60 * 1000);
    return { jti: payload.jti, expireLe };
  }

  /**
   * @deprecated Conservé pour compatibilité avec les tests existants.
   * Utiliser extraireEtVerifierJetonRetrait() + consommation dans la tx DB.
   */
  verifierEtConsommerJetonRetrait(jetonBrut: string, membreId: number): void {
    this.extraireEtVerifierJetonRetrait(jetonBrut, membreId);
  }

  /**
   * Retirable réel d'un membre : solde de cotisation − fonds de caisse
   * − soldes bloqués − retraits de cotisation en attente.
   */
  private async calculerRetirable(
    membreId: number,
    portefeuille: Portefeuille,
    manager: EntityManager,
  ): Promise<{ retirableReel: number; retraitReserve: number }> {
    const fondsCaisseResult = await manager
      .getRepository(EcritureComptable)
      .createQueryBuilder('e')
      .select('COALESCE(SUM(e.montant), 0)', 'total')
      .where('e.membre_id = :membreId', { membreId })
      .andWhere('e.type = :type', { type: TypeEcriture.FONDS_CAISSE })
      .getRawOne<{ total: string }>();
    const fondsCaisseRetenu = Number(fondsCaisseResult?.total ?? 0);

    const retirable = Math.max(
      0,
      portefeuille.soldeCotisation -
        fondsCaisseRetenu -
        portefeuille.soldeBloque,
    );

    // NB : `epargne_id IS NULL` isole les retraits de cotisation des retraits
    // d'épargne (même type `retrait`, mais sans effet sur la cotisation).
    const retraitReserveResult = await manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .select('COALESCE(SUM(tx.montant), 0)', 'total')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
      .andWhere('tx.statut = :statut', { statut: StatutTransaction.EN_ATTENTE })
      .andWhere('tx.epargne_id IS NULL')
      .getRawOne<{ total: string }>();
    const retraitReserve = Number(retraitReserveResult?.total ?? 0);

    return {
      retirableReel: Math.max(0, retirable - retraitReserve),
      retraitReserve,
    };
  }

  /**
   * Argent de cotisation encore pénalisable (décision du 14/12/2026) :
   * argent versé pour les cycles NON bouclés (en cours ou terminés, dont au
   * moins un jour n'est pas payé), fonds de caisse de ces cycles déduits,
   * moins la part pénalisée des retraits déjà faits ou en attente (le même
   * argent n'est jamais pénalisé deux fois).
   *
   * Limite connue : si un cycle se boucle après un retrait pénalisé, ce
   * retrait reste déduit ; le membre est alors un peu moins pénalisé.
   */
  private async calculerArgentPenalisable(
    membreId: number,
    manager: EntityManager,
  ): Promise<number> {
    const verse = await manager
      .getRepository(EcritureComptable)
      .createQueryBuilder('e')
      .select(
        `COALESCE(SUM(CASE
          WHEN e.type = 'cotisation' AND e.sens = 'credit' THEN e.montant
          WHEN e.type = 'cotisation' AND e.sens = 'debit' THEN -e.montant
          WHEN e.type = 'fonds_caisse' THEN -e.montant
          ELSE 0 END), 0)`,
        'total',
      )
      .where('e.membre_id = :membreId', { membreId })
      .andWhere('e.cycle_id IS NOT NULL')
      .andWhere(
        `EXISTS (SELECT 1 FROM jours_cotisation j WHERE j.cycle_id = e.cycle_id AND j.statut IN ('a_payer', 'perdu'))`,
      )
      .getRawOne<{ total: string }>();

    const dejaPenalise = await manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .select('COALESCE(SUM(tx.montant_penalise), 0)', 'total')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
      .andWhere('tx.statut IN (:...statuts)', {
        statuts: [StatutTransaction.REUSSI, StatutTransaction.EN_ATTENTE],
      })
      .andWhere('tx.epargne_id IS NULL')
      .getRawOne<{ total: string }>();

    return Math.max(
      0,
      Number(verse?.total ?? 0) - Number(dejaPenalise?.total ?? 0),
    );
  }

  /**
   * Taux et base d'un retrait de cotisation (décision du 14/12/2026).
   *
   * - L'argent des cycles bouclés (31 jours payés) est libre et part en
   *   premier : `retenue_retrait_cotisation` (0 aujourd'hui).
   * - Le reste vient de cycles non bouclés (en cours, ou terminés sans être
   *   bouclés) : `penalite_retrait_cotisation` sur `montantPenalise`.
   *
   * TODO(decision) : retrait mixte (libre + pénalisé). La part libre n'a
   *   aucune retenue. Sans effet tant que `retenue_retrait_cotisation` = 0 ;
   *   à revoir si M. Roland rétablit une retenue sur l'argent bouclé.
   *
   * Pas de repli : un taux absent de ParametreSysteme fait échouer le retrait.
   */
  private async determinerRetenue(
    membreId: number,
    montant: number,
    retirable: number,
    manager: EntityManager,
  ): Promise<{
    taux: number;
    estAnticipe: boolean;
    dateEcheance: string | null;
    cycleEnCoursBoucle: boolean | null;
    montantSansPenalite: number;
    montantPenalise: number;
    /** Part du montant soumise au taux. */
    baseRetenue: number;
  }> {
    const cycle = await manager
      .getRepository(Cycle)
      .createQueryBuilder('c')
      .innerJoin('c.souscription', 's')
      .leftJoinAndSelect('c.jourCotisations', 'j')
      .where('s.membre_id = :membreId', { membreId })
      .andWhere('c.statut = :statut', { statut: StatutCycle.EN_COURS })
      .getOne();
    const dateEcheance = cycle?.dateFin ?? null;
    const cycleEnCoursBoucle = cycle
      ? estCycleBoucle(cycle.jourCotisations ?? [])
      : null;

    const repartition = repartirRetraitCotisation(
      montant,
      retirable,
      await this.calculerArgentPenalisable(membreId, manager),
    );
    if (repartition.montantPenalise > 0) {
      const taux = await this.parametres.getNumber(
        'penalite_retrait_cotisation',
      );
      return {
        taux,
        estAnticipe: true,
        dateEcheance,
        cycleEnCoursBoucle,
        ...repartition,
        baseRetenue: repartition.montantPenalise,
      };
    }

    const taux = await this.parametres.getNumber('retenue_retrait_cotisation');
    return {
      taux,
      estAnticipe: false,
      dateEcheance,
      cycleEnCoursBoucle,
      montantSansPenalite: montant,
      montantPenalise: 0,
      baseRetenue: montant,
    };
  }

  /**
   * Aperçu d'un retrait de cotisation (lecture seule, sans jeton) : mêmes
   * règles et même calcul que `creer()`.
   */
  async apercu(
    membreId: number,
    demande: { montant?: number; total?: boolean },
  ): Promise<ApercuRetraitCotisation> {
    const aMontant = demande.montant !== undefined;
    const aTotal = demande.total === true;
    if (aMontant === aTotal) {
      throw new BadRequestException(
        'Fournissez `montant` (entier positif) ou `total=true`, pas les deux.',
      );
    }
    const manager = this.txRepo.manager;
    const portefeuille = await manager
      .getRepository(Portefeuille)
      .createQueryBuilder('p')
      .where('p.membre_id = :membreId', { membreId })
      .getOne();
    if (!portefeuille) {
      throw new UnprocessableEntityException('Portefeuille introuvable.');
    }
    const { retirableReel } = await this.calculerRetirable(
      membreId,
      portefeuille,
      manager,
    );
    if (retirableReel === 0) {
      throw new UnprocessableEntityException('Votre solde disponible est nul.');
    }
    const montant = aTotal ? retirableReel : demande.montant!;
    if (montant > retirableReel) {
      throw new UnprocessableEntityException(
        'Montant supérieur au solde disponible.',
      );
    }

    const retenue = await this.determinerRetenue(
      membreId,
      montant,
      retirableReel,
      manager,
    );
    const pourcentageFraisRetrait = await this.parametres
      .getNumber('pourcentage_frais_retrait')
      .catch(() => 0);
    const calcul = calculerRetraitAvecRetenue(
      montant,
      retenue.taux,
      pourcentageFraisRetrait,
      retenue.baseRetenue,
    );
    return {
      montant,
      tauxApplicable: retenue.taux,
      estAnticipe: retenue.estAnticipe,
      dateEcheance: retenue.dateEcheance,
      cycleEnCoursBoucle: retenue.cycleEnCoursBoucle,
      montantSansPenalite: retenue.montantSansPenalite,
      montantPenalise: retenue.montantPenalise,
      retenue: calcul.retenue,
      frais: calcul.frais,
      netEstime: Math.max(0, calcul.net),
      estRealisable: calcul.net > 0,
    };
  }

  /**
   * Initie un retrait de cotisation vers Mobile Money.
   *
   * Flux :
   * 1. Valider le DTO (montant XOR total).
   * 2. Vérifier et extraire le jti du jeton de retrait.
   * 3. Transaction DB avec verrou pessimiste sur Portefeuille :
   *    a. Consommer le jeton (INSERT jti — contrainte unique → 401 si rejoué).
   *    b. Calculer retirable (solde - fondsCaisse - bloqué - retraitsEnAttente).
   *    c. Garde-fous solde et retrait en cours.
   *    d. Créer la Transaction en base (statut en_attente).
   * 4. Appeler FedaPay Payout.
   * 5. Mettre à jour idFedapay.
   */
  async creer(
    membreId: number,
    dto: CreerRetraitDto,
  ): Promise<ResultatRetrait> {
    // ---- 1. Valider le DTO ----
    const aMontant = dto.montant !== undefined && dto.montant > 0;
    const aTotal = dto.total === true;
    if (!aMontant && !aTotal) {
      throw new BadRequestException(
        'Fournissez `montant` (entier positif) ou `total: true`.',
      );
    }
    if (aMontant && aTotal) {
      throw new BadRequestException(
        "`montant` et `total` sont exclusifs : choisissez l'un ou l'autre.",
      );
    }

    // ---- 2. Vérifier le jeton (hors transaction DB) ----
    const { jti, expireLe } = this.extraireEtVerifierJetonRetrait(
      dto.jetonRetrait,
      membreId,
    );

    // ---- 2 bis. Pays du membre et moyen de paiement choisi (facultatif) ----
    const pays = await this.paysService.duMembre(membreId);
    const moyen =
      dto.moyenPaiementId !== undefined
        ? await this.paysService.moyenDeRetrait(pays.code, dto.moyenPaiementId)
        : null;

    // ---- 3. Transaction DB avec verrou pessimiste ----
    const etat: {
      savedTx: Transaction | null;
      montantDemande: number;
      fraisFedapay: number;
      montantRetenu: number;
    } = { savedTx: null, montantDemande: 0, fraisFedapay: 0, montantRetenu: 0 };

    await this.txRepo.manager.transaction(async (manager) => {
      // a. Consommer le jeton DANS la transaction DB.
      //    La contrainte UNIQUE sur jti garantit qu'une seule demande passe.
      //    Si le jti est déjà présent → violation d'unicité → 401.
      try {
        const jetonConsomme = manager
          .getRepository(JetonRetraitConsomme)
          .create({ jti, expireLe });
        await manager.getRepository(JetonRetraitConsomme).save(jetonConsomme);
      } catch {
        throw new UnauthorizedException(
          'Ce jeton de retrait a déjà été utilisé.',
        );
      }

      // Verrou pessimiste sur le portefeuille du membre.
      const portefeuille = await manager
        .getRepository(Portefeuille)
        .createQueryBuilder('p')
        .setLock('pessimistic_write')
        .where('p.membre_id = :membreId', { membreId })
        .getOne();
      if (!portefeuille) {
        throw new UnprocessableEntityException('Portefeuille introuvable.');
      }

      // b-d. Retirable réel (solde − fonds de caisse − bloqué − retraits en attente).
      const { retirableReel, retraitReserve } = await this.calculerRetirable(
        membreId,
        portefeuille,
        manager,
      );

      // e. Vérifier qu'il y a quelque chose à retirer.
      if (retirableReel === 0) {
        throw new UnprocessableEntityException(
          'Votre solde disponible est nul.',
        );
      }

      // f. Montant demandé.
      etat.montantDemande = aTotal ? retirableReel : dto.montant!;

      // g. Vérifier que le montant ne dépasse pas le retirable.
      if (etat.montantDemande > retirableReel) {
        throw new UnprocessableEntityException(
          'Montant supérieur au solde disponible.',
        );
      }

      // C. Garde-fou soldeBloque pour retrait total.
      //    TODO(decision) [prompt 7] : que faire d'un retrait total quand des
      //    gages actifs existent ? Actuellement on refuse ; à reconsidérer
      //    quand le prompt 7 (prêts) sera implémenté.
      if (aTotal && portefeuille.soldeBloque > 0) {
        throw new UnprocessableEntityException(
          'Retrait total impossible : des fonds sont bloqués comme garantie de prêt.',
        );
      }

      // h. Vérifier qu'aucun retrait n'est déjà en cours.
      if (retraitReserve > 0) {
        throw new ConflictException('Un retrait est déjà en cours.');
      }

      // i. Calculer les frais.
      const pourcentageFraisRetrait = await this.parametres
        .getNumber('pourcentage_frais_retrait')
        .catch(() => 0);
      // i bis. Pénalité sur l'argent de cycles non bouclés, ou retenue sur
      //       l'argent de cycles bouclés.
      const retenue = await this.determinerRetenue(
        membreId,
        etat.montantDemande,
        retirableReel,
        manager,
      );
      const calcul = calculerRetraitAvecRetenue(
        etat.montantDemande,
        retenue.taux,
        pourcentageFraisRetrait,
        retenue.baseRetenue,
      );
      if (calcul.net <= 0) {
        throw new UnprocessableEntityException(
          'Montant trop faible : la retenue et les frais dépassent le montant demandé.',
        );
      }
      etat.fraisFedapay = calcul.frais;
      etat.montantRetenu = calcul.retenue;

      // j. Créer la transaction.
      const dateStr = dateLocaleISO(pays.fuseau).replace(/-/g, '');
      const referenceUnique = `TX-${membreId}-${dateStr}-${randomUUID().slice(0, 8)}`;
      const tx = manager.getRepository(Transaction).create({
        type: TypeTransaction.RETRAIT,
        montant: etat.montantDemande,
        fraisFedapay: etat.fraisFedapay,
        referenceUnique,
        idFedapay: null,
        statut: StatutTransaction.EN_ATTENTE,
        joursCibles: null,
        estRetraitTotal: aTotal,
        montantRetenu: calcul.retenue,
        tauxRetenue: retenue.taux,
        estAnticipe: retenue.estAnticipe,
        montantPenalise: retenue.estAnticipe ? retenue.montantPenalise : 0,
        membre: { id: membreId },
        moyenPaiement: moyen ? { id: moyen.id } : null,
      });

      // k. Sauvegarder.
      etat.savedTx = await manager.getRepository(Transaction).save(tx);
    });

    if (!etat.savedTx) {
      throw new UnprocessableEntityException(
        'Erreur interne lors de la création du retrait.',
      );
    }
    const savedTx: Transaction = etat.savedTx;

    // ---- 4. Appeler FedaPay Payout ----
    const membre = await this.membreRepo.findOneBy({ id: membreId });
    if (!membre) {
      throw new BadRequestException('Membre introuvable.');
    }
    const montantVerse =
      etat.montantDemande - etat.fraisFedapay - etat.montantRetenu;
    try {
      const resultat = await this.fedapayClient.creerEtEnvoyerPayout({
        montant: montantVerse,
        description: 'Retrait Le Refuge',
        referenceUnique: savedTx.referenceUnique,
        mode: moyen?.code,
        client: { nom: membre.nom, phone: membre.phone, pays },
      });
      // ---- 5. Mettre à jour idFedapay ----
      savedTx.idFedapay = resultat.idFedapayPayout;
      const finalTx = await this.txRepo.save(savedTx);
      return { transaction: finalTx };
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerEtEnvoyerPayout pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      savedTx.statut = StatutTransaction.ECHOUE;
      await this.txRepo.save(savedTx);
      throw new ServiceUnavailableException(
        'Service de paiement indisponible.',
      );
    }
  }
}
