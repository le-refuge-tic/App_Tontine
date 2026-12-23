import {
  ConflictException,
  ServiceUnavailableException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  EntityManager,
  In,
  IsNull,
  LessThan,
  Not,
  Repository,
} from 'typeorm';
import { Transaction } from './entities/transaction.entity';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { Epargne } from '../epargne/entities/epargne.entity';
import { Notification } from '../notification/entities/notification.entity';
import { NotificationService } from '../notification/notification.service';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import {
  SensEcriture,
  SourceCaisse,
  StatutCycle,
  StatutEpargne,
  StatutJourCotisation,
  StatutTransaction,
  TypeEcriture,
  TypeNotification,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { PaysService } from '../pays/pays.service';

/**
 * Statuts FedaPay d'une transaction réellement payée (`transferred` : payée,
 * puis reversée sur le compte du marchand).
 */
const STATUTS_FEDAPAY_PAYES: readonly string[] = ['approved', 'transferred'];

/** Refus FedaPay. Pas définitif : le client peut retenter le paiement. */
const STATUTS_FEDAPAY_REFUSES: readonly string[] = ['declined', 'canceled'];

/** Paiement jamais fait dans les 24 h : ne peut plus être payé. */
const STATUT_FEDAPAY_EXPIRE = 'expired';

/** Statuts FedaPay d'un retrait (payout). */
const STATUT_PAYOUT_ENVOYE = 'sent';
const STATUT_PAYOUT_ECHOUE = 'failed';
/** Retrait encore en attente après ce délai : signalé dans les logs. */
const RETRAIT_LENT_MS = 60 * 60 * 1000;

/** Dépôts non crédités : un paiement peut encore arriver dessus. */
const STATUTS_DEPOT_FERMES = [
  StatutTransaction.ECHOUE,
  StatutTransaction.ANNULE,
];

/** Ce que dit FedaPay d'un dépôt, une fois la base mise à jour. */
type EtatFedapay = 'paye' | 'refuse' | 'expire' | 'en_cours' | 'inconnu';

/** Âge des dépôts en attente vérifiés par la tâche automatique. */
const VERIFICATION_AGE_MIN_MS = 2 * 60 * 1000; // avant : l'app suit déjà le dépôt
const VERIFICATION_AGE_MAX_MS = 30 * 24 * 60 * 60 * 1000;
/** Nombre maximal de dépôts vérifiés à chaque passage. */
const VERIFICATION_MAX_DEPOTS = 100;
/**
 * Dépôts refusés ou annulés : surveillés 7 jours. FedaPay ferme un paiement non
 * fait au bout de 24 h ; le reste est une marge si le serveur a dormi longtemps.
 */
const VERIFICATION_FERMES_AGE_MAX_MS = 7 * 24 * 60 * 60 * 1000;
/** Dépôt resté sans identifiant FedaPay : le serveur s'est arrêté en route. */
const DEPOT_INACHEVE_AGE_MS = 15 * 60 * 1000;

export interface PageOptions {
  skip?: number;
  take?: number;
}

@Injectable()
export class TransactionService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TransactionService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly repo: Repository<Transaction>,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly notificationService: NotificationService,
    private readonly paysService: PaysService,
  ) {}

  /** Date du jour (`YYYY-MM-DD`) au fuseau du pays du membre. */
  private async dateDuJour(membreId: number): Promise<string> {
    return dateLocaleISO(await this.paysService.fuseauDuMembre(membreId));
  }

  findAll(membreId?: number, options?: PageOptions): Promise<Transaction[]> {
    return membreId !== undefined
      ? this.repo.find({
          where: { membre: { id: membreId } },
          skip: options?.skip,
          take: options?.take,
          order: { dateOperation: 'DESC' },
        })
      : this.repo.find({
          skip: options?.skip,
          take: options?.take,
          order: { dateOperation: 'DESC' },
        });
  }

  async findOne(id: number, membreId?: number): Promise<Transaction> {
    const t = await this.repo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!t) throw new NotFoundException(`Transaction introuvable : ${id}.`);
    if (membreId !== undefined && t.membre.id !== membreId) {
      throw new NotFoundException(`Transaction introuvable : ${id}.`);
    }
    return t;
  }

  /**
   * Comme `findOne`, mais un dépôt encore en attente est d'abord vérifié chez
   * FedaPay : s'il y est payé, il est confirmé tout de suite.
   *
   * Filet de sécurité quand le webhook n'arrive pas (désactivé, signature
   * refusée, serveur endormi) : sans lui, un dépôt payé resterait en attente.
   * Un refus n'est pas traité ici : FedaPay permet de retenter le paiement. Un
   * dépôt expiré, lui, passe à `echoue`.
   *
   * Même filet pour un retrait en attente (`synchroniserRetrait`).
   */
  async findOneAJour(id: number, membreId?: number): Promise<Transaction> {
    const t = await this.findOne(id, membreId);
    if (t.type === TypeTransaction.RETRAIT) {
      return (await this.synchroniserRetrait(t))
        ? this.findOne(id, membreId)
        : t;
    }
    const etat = await this.synchroniserAvecFedapay(t);
    return etat === 'paye' || etat === 'expire'
      ? this.findOne(id, membreId)
      : t;
  }

  /**
   * Annule un dépôt en attente, à la demande du membre. Renvoie la transaction
   * dans son état réel : `annule`, mais aussi `reussi` si le paiement était déjà
   * passé, ou `echoue` s'il avait été refusé.
   *
   * Sans danger si on l'appelle plusieurs fois, ou pendant que le webhook
   * confirme le dépôt. Si le membre valide le paiement sur son téléphone après
   * l'annulation, `confirmer` crédite quand même son argent.
   *
   * @throws NotFoundException si la transaction n'est pas au membre.
   * @throws ConflictException si c'est un retrait.
   * @throws ServiceUnavailableException si FedaPay est injoignable.
   */
  async annuler(id: number, membreId: number): Promise<Transaction> {
    const t = await this.findOne(id, membreId);
    if (t.type !== TypeTransaction.DEPOT) {
      throw new ConflictException('Seul un dépôt peut être annulé.');
    }
    if (t.statut !== StatutTransaction.EN_ATTENTE) return t;

    const etat = await this.synchroniserAvecFedapay(t);
    if (etat === 'inconnu' && t.idFedapay) {
      // Il a peut-être déjà payé : annuler sans le savoir le pousserait à payer
      // une deuxième fois.
      throw new ServiceUnavailableException(
        'Impossible de vérifier votre paiement pour le moment. Réessayez dans un instant.',
      );
    }
    if (etat === 'refuse') {
      await this.fermerDepot(id, StatutTransaction.ECHOUE);
    } else if (etat === 'en_cours' || etat === 'inconnu') {
      await this.fermerDepot(id, StatutTransaction.ANNULE);
    }
    return this.findOne(id, membreId);
  }

  /**
   * Au démarrage du serveur, rattrape les paiements confirmés pendant son
   * arrêt (hébergement gratuit : il s'endort). N'attend pas la fin, pour ne pas
   * retarder le démarrage.
   */
  onApplicationBootstrap(): void {
    void this.verifierDepotsEnAttente();
    void this.verifierDepotsFermes();
    void this.verifierRetraitsEnAttente();
  }

  /**
   * Toutes les 5 minutes : relit chez FedaPay les retraits en attente. Les
   * événements webhook des retraits ne sont pas documentés par FedaPay : sans
   * cette tâche, un retrait versé pourrait rester « en attente » et bloquer les
   * retraits suivants du membre.
   */
  @Cron('*/5 * * * *', {
    name: 'verification-retraits-en-attente',
    waitForCompletion: true,
  })
  async verifierRetraitsEnAttente(): Promise<void> {
    try {
      const retraits = await this.repo.find({
        where: {
          type: TypeTransaction.RETRAIT,
          statut: StatutTransaction.EN_ATTENTE,
        },
        order: { dateOperation: 'DESC' },
        take: VERIFICATION_MAX_DEPOTS,
      });
      for (const retrait of retraits) {
        const ferme = await this.synchroniserRetrait(retrait);
        if (
          !ferme &&
          Date.now() - retrait.dateOperation.getTime() > RETRAIT_LENT_MS
        ) {
          // Jamais fermé tout seul : l'argent est peut-être déjà parti.
          this.logger.warn(
            `Retrait ${retrait.id} en attente depuis plus d'une heure (payout ${retrait.idFedapay ?? 'inconnu'}) : à vérifier sur le tableau de bord FedaPay.`,
          );
        }
      }
    } catch (err: unknown) {
      this.logger.error(
        `Vérification des retraits en attente impossible : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Toutes les 5 minutes : vérifie chez FedaPay les dépôts restés en attente
   * et confirme ceux qui sont payés, même si le membre a quitté l'écran de
   * paiement et que le webhook n'est jamais arrivé.
   */
  @Cron('*/5 * * * *', {
    name: 'verification-depots-en-attente',
    waitForCompletion: true,
  })
  async verifierDepotsEnAttente(): Promise<void> {
    try {
      const maintenant = Date.now();
      const depots = await this.repo.find({
        where: {
          type: TypeTransaction.DEPOT,
          statut: StatutTransaction.EN_ATTENTE,
          idFedapay: Not(IsNull()),
          dateOperation: Between(
            new Date(maintenant - VERIFICATION_AGE_MAX_MS),
            new Date(maintenant - VERIFICATION_AGE_MIN_MS),
          ),
        },
        order: { dateOperation: 'DESC' },
        take: VERIFICATION_MAX_DEPOTS,
      });
      for (const depot of depots) await this.synchroniserAvecFedapay(depot);

      // Dépôts jamais transmis à FedaPay (arrêt du serveur pendant la
      // création) : impayables, ils bloqueraient les jours de cotisation visés.
      await this.repo.update(
        {
          type: TypeTransaction.DEPOT,
          statut: StatutTransaction.EN_ATTENTE,
          idFedapay: IsNull(),
          dateOperation: LessThan(new Date(maintenant - DEPOT_INACHEVE_AGE_MS)),
        },
        { statut: StatutTransaction.ECHOUE },
      );
    } catch (err: unknown) {
      this.logger.error(
        `Vérification des dépôts en attente impossible : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Toutes les 15 minutes : dépôts refusés ou annulés depuis moins de 7 jours. Si
   * le membre a finalement payé (2e essai, validation tardive) et que le webhook
   * n'est pas arrivé, son argent est crédité.
   */
  @Cron('*/15 * * * *', {
    name: 'verification-depots-fermes',
    waitForCompletion: true,
  })
  async verifierDepotsFermes(): Promise<void> {
    try {
      const depots = await this.repo.find({
        where: {
          type: TypeTransaction.DEPOT,
          statut: In(STATUTS_DEPOT_FERMES),
          idFedapay: Not(IsNull()),
          dateOperation: Between(
            new Date(Date.now() - VERIFICATION_FERMES_AGE_MAX_MS),
            new Date(),
          ),
        },
        order: { dateOperation: 'DESC' },
        take: VERIFICATION_MAX_DEPOTS,
      });
      if (depots.length === VERIFICATION_MAX_DEPOTS) {
        this.logger.warn(
          `Dépôts refusés ou annulés : plus de ${VERIFICATION_MAX_DEPOTS} en 7 jours, les plus anciens ne sont pas vérifiés.`,
        );
      }
      for (const depot of depots) await this.synchroniserAvecFedapay(depot);
    } catch (err: unknown) {
      this.logger.error(
        `Vérification des dépôts refusés ou annulés impossible : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Lit l'état d'un dépôt non crédité chez FedaPay et met la base à jour : payé
   * → confirmé, expiré → `echoue`. Un refus est seulement signalé (le client
   * peut retenter). Ne lève jamais d'erreur.
   *
   * `inconnu` : FedaPay n'a rien pu dire. Si le dépôt est payé mais que la
   * confirmation échoue, renvoie `paye` : il reste en l'état et sera réessayé,
   * surtout pas annulé.
   */
  private async synchroniserAvecFedapay(t: Transaction): Promise<EtatFedapay> {
    const { id } = t;
    if (
      t.type !== TypeTransaction.DEPOT ||
      t.statut === StatutTransaction.REUSSI ||
      !t.idFedapay
    ) {
      return 'inconnu';
    }

    let statut: string;
    try {
      ({ statut } = await this.fedapayClient.lireTransaction(t.idFedapay));
    } catch (err: unknown) {
      this.logger.error(
        `Vérification FedaPay impossible pour la transaction ${id} : ${(err as Error).message}`,
      );
      return 'inconnu';
    }

    if (STATUTS_FEDAPAY_PAYES.includes(statut)) {
      try {
        // `confirmer` pose un verrou et ne fait rien si le webhook est déjà passé.
        await this.repo.manager.transaction((manager) =>
          this.confirmer(id, manager),
        );
        this.logger.warn(
          `Transaction ${id} confirmée par relecture FedaPay (webhook non reçu).`,
        );
      } catch (err: unknown) {
        this.logger.error(
          `Transaction ${id} payée chez FedaPay mais non confirmée : ${(err as Error).message}`,
        );
      }
      return 'paye';
    }
    if (statut === STATUT_FEDAPAY_EXPIRE) {
      try {
        await this.fermerDepot(id, StatutTransaction.ECHOUE);
      } catch (err: unknown) {
        this.logger.error(
          `Transaction ${id} expirée mais non fermée : ${(err as Error).message}`,
        );
      }
      return 'expire';
    }
    return STATUTS_FEDAPAY_REFUSES.includes(statut) ? 'refuse' : 'en_cours';
  }

  /**
   * Relit un retrait en attente chez FedaPay : `sent` → confirmé, `failed` →
   * `echoue` (l'argent reste au membre). Vrai si la base a changé. Ne lève
   * jamais d'erreur ; en cas de doute, le retrait reste en attente.
   */
  private async synchroniserRetrait(t: Transaction): Promise<boolean> {
    if (t.statut !== StatutTransaction.EN_ATTENTE || !t.idFedapay) return false;
    try {
      const { statut, erreur } = await this.fedapayClient.lirePayout(
        t.idFedapay,
      );
      if (statut === STATUT_PAYOUT_ENVOYE) {
        // Verrou et « encore en attente » vérifiés dans `confirmer`.
        await this.repo.manager.transaction((manager) =>
          this.confirmer(t.id, manager),
        );
        return true;
      }
      if (statut === STATUT_PAYOUT_ECHOUE) {
        this.logger.warn(
          `Retrait ${t.id} échoué chez FedaPay (payout ${t.idFedapay}) : ${erreur ?? 'aucune raison donnée'}.`,
        );
        await this.echouer(t.id, this.repo.manager);
        return true;
      }
    } catch (err: unknown) {
      this.logger.error(
        `Vérification FedaPay impossible pour le retrait ${t.id} : ${(err as Error).message}`,
      );
    }
    return false;
  }

  /**
   * Ferme un dépôt sans le créditer, seulement s'il est encore en attente : un
   * dépôt confirmé entre-temps n'est jamais écrasé (condition dans la requête).
   */
  private async fermerDepot(
    id: number,
    statut: StatutTransaction.ECHOUE | StatutTransaction.ANNULE,
  ): Promise<void> {
    await this.repo.update(
      { id, statut: StatutTransaction.EN_ATTENTE },
      { statut },
    );
  }

  /**
   * Confirme une transaction approuvée par FedaPay. Aiguille selon le type
   * d'opération :
   *
   * - Transaction liée à une épargne (`epargne` non null) :
   *     · RETRAIT → confirmerRetraitEpargne()
   *     · DEPOT   → confirmerDepotEpargne()
   * - Sinon (cotisation, comportement inchangé) :
   *     · RETRAIT → confirmerRetrait()
   *     · DEPOT   → confirmerDepot()
   *
   * L'aiguillage épargne/cotisation se fait sur la présence d'une épargne
   * liée (`transaction.epargne`), et non sur le `type` (les dépôts et retraits
   * d'épargne partagent les mêmes valeurs d'enum `depot`/`retrait` que la
   * cotisation).
   *
   * Idempotence : une transaction déjà REUSSI n'est jamais créditée deux fois.
   * Le verrou pessimiste est posé sur la ligne Transaction elle-même afin que
   * deux webhooks simultanés ne passent pas tous les deux.
   *
   * Paiement tardif : un DÉPÔT `echoue` ou `annule` est confirmé quand même,
   * car FedaPay a réellement encaissé l'argent (2e essai après un refus,
   * validation sur le téléphone après une annulation). Le membre est prévenu.
   * Un RETRAIT, lui, n'est confirmé que s'il est en attente.
   *
   * Un second verrou, sur le portefeuille, fait passer une par une les
   * opérations d'un même membre : sans lui, deux dépôts confirmés en même temps
   * écrasent leurs soldes et prélèvent deux fois le fonds de caisse.
   */
  async confirmer(
    transactionId: number,
    manager: EntityManager,
  ): Promise<void> {
    const txRepo = manager.getRepository(Transaction);

    // Verrou pessimiste + contrôle d'idempotence dans la même transaction DB.
    // Deux webhooks simultanés acquièrent le verrou l'un après l'autre ;
    // le second trouve un dépôt déjà REUSSI et sort sans rien faire.
    // 1) Verrou seul, sans aucune relation.
    const verrou = await txRepo.findOne({
      where: { id: transactionId },
      lock: { mode: 'pessimistic_write' },
      loadEagerRelations: false,
    });
    if (!verrou) {
      throw new NotFoundException(
        `Transaction introuvable : ${transactionId}.`,
      );
    }

    const tardif =
      verrou.type === TypeTransaction.DEPOT &&
      STATUTS_DEPOT_FERMES.includes(verrou.statut);
    if (verrou.statut !== StatutTransaction.EN_ATTENTE && !tardif) {
      return;
    }

    // 2) Chargement des relations (le verrou reste tenu jusqu'à la fin
    //    de la transaction, car c'est le même manager).
    const transaction = await txRepo.findOne({
      where: { id: transactionId },
      relations: {
        membre: true,
        epargne: true,
        retraitEpargne: true,
        cycle: true,
      },
    });
    if (!transaction) {
      throw new NotFoundException(
        `Transaction introuvable : ${transactionId}.`,
      );
    }

    // 3) Une seule opération à la fois par membre (même verrou que les
    //    retraits). Toujours APRÈS celui de la transaction.
    await manager
      .getRepository(Portefeuille)
      .createQueryBuilder('p')
      .setLock('pessimistic_write')
      .where('p.membre_id = :membreId', { membreId: transaction.membre.id })
      .getOne();

    // Opération d'épargne ?
    if (transaction.epargne != null) {
      if (transaction.type === TypeTransaction.RETRAIT) {
        await this.confirmerRetraitEpargne(transaction, manager);
      } else {
        await this.confirmerDepotEpargne(transaction, manager);
      }
    } else if (transaction.type === TypeTransaction.RETRAIT) {
      await this.confirmerRetrait(transaction, manager);
    } else {
      await this.confirmerDepot(transaction, manager);
    }

    if (tardif) {
      this.logger.warn(
        `Transaction ${transactionId} payée après avoir été « ${verrou.statut} » : créditée.`,
      );
      await this.notifierPaiementTardif(transaction, manager);
    }
  }

  /**
   * Prévient le membre que son argent est bien arrivé. Écrite avec le crédit
   * (une seule fois, annulée avec lui), mais dans un point de sauvegarde : une
   * notification impossible n'empêche jamais de créditer.
   */
  private async notifierPaiementTardif(
    transaction: Transaction,
    manager: EntityManager,
  ): Promise<void> {
    try {
      const membreId = transaction.membre.id;
      const { symboleDevise } = await this.paysService.duMembre(membreId);
      const destination =
        transaction.epargne != null
          ? `votre projet « ${transaction.epargne.nom} »`
          : 'votre solde de cotisation';
      await manager.transaction((m) =>
        m.getRepository(Notification).insert({
          membre: { id: membreId },
          type: TypeNotification.DEPOT_CONFIRME,
          message: `Votre paiement de ${transaction.montant} ${symboleDevise} a finalement été reçu. Il est pris en compte dans ${destination}.`,
        }),
      );
    } catch (err: unknown) {
      this.logger.warn(
        `Notification de paiement tardif impossible pour la transaction ${transaction.id} : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Passe une transaction en attente à `echoue`. Sans effet sur une
   * transaction déjà réussie ou annulée.
   */
  async echouer(transactionId: number, manager: EntityManager): Promise<void> {
    await manager
      .getRepository(Transaction)
      .update(
        { id: transactionId, statut: StatutTransaction.EN_ATTENTE },
        { statut: StatutTransaction.ECHOUE },
      );
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Confirmation d'un dépôt
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Confirme un dépôt approuvé par FedaPay. Effets :
   *
   * 1. Met le statut à `reussi` et relit les frais réels depuis FedaPay.
   * 2. Marque chaque jour ciblé comme payé (ou rattrapé s'il était perdu).
   * 3. Enregistre les écritures comptables (cotisation + fonds_caisse si premier
   *    dépôt du cycle).
   * 4. Recalcule le portefeuille du membre depuis le grand livre.
   */
  private async confirmerDepot(
    transaction: Transaction,
    manager: EntityManager,
  ): Promise<void> {
    const txRepo = manager.getRepository(Transaction);

    // 1. Relire les frais réels depuis FedaPay.
    if (transaction.idFedapay) {
      try {
        const fedaTx = await this.fedapayClient.lireTransaction(
          transaction.idFedapay,
        );
        transaction.fraisFedapay = fedaTx.fees;
      } catch (err: unknown) {
        this.logger.warn(
          `Impossible de relire les frais FedaPay pour la transaction ${transaction.id} : ${(err as Error).message}`,
        );
      }
    }
    transaction.statut = StatutTransaction.REUSSI;
    await txRepo.save(transaction);

    const membreId = transaction.membre.id;
    const jourIds = transaction.joursCibles ?? [];

    if (jourIds.length === 0) {
      await this.recalculerPortefeuille(membreId, manager);
      return;
    }

    // 2. Charger les jours avec leur cycle pour les regrouper.
    const jourRepo = manager.getRepository(JourCotisation);
    const jours = await jourRepo.find({
      where: jourIds.map((id) => ({ id })),
      relations: { cycle: true },
    });

    // Marquer chaque jour payé (ou rattrapé).
    for (const jour of jours) {
      const restant = jour.montantDu - jour.montantPaye;
      if (restant > 0) {
        await this.marquerPayeAvecManager(jour, restant, manager);
      }
    }

    // 3. Écritures comptables — grouper par cycle.
    const parCycle = new Map<number, JourCotisation[]>();
    for (const jour of jours) {
      const cycleId = jour.cycle.id;
      if (!parCycle.has(cycleId)) parCycle.set(cycleId, []);
      parCycle.get(cycleId)!.push(jour);
    }

    const caisseRepo = manager.getRepository(CaisseApplication);
    const cycleRepo = manager.getRepository(Cycle);

    for (const [cycleId, joursduCycle] of parCycle) {
      const montantCotisation = joursduCycle.reduce(
        (s, j) => s + j.montantDu,
        0,
      );

      // Écriture cotisation (crédit).
      await EcritureComptable.enregistrer(manager, {
        type: TypeEcriture.COTISATION,
        montant: montantCotisation,
        sens: SensEcriture.CREDIT,
        description: `Cotisation cycle ${cycleId}`,
        membre: { id: membreId },
        transaction: { id: transaction.id },
        cycle: { id: cycleId },
        pret: null,
        remboursement: null,
      });

      // Fonds de caisse — au premier dépôt du cycle uniquement.
      const doitRetenir = await this.doitRetenirFondsCaisse(cycleId, manager);
      if (doitRetenir) {
        const cycle = await cycleRepo.findOne({ where: { id: cycleId } });
        if (cycle && cycle.fondsCaisseRetenu > 0) {
          const ecritureFonds = await EcritureComptable.enregistrer(manager, {
            type: TypeEcriture.FONDS_CAISSE,
            montant: cycle.fondsCaisseRetenu,
            sens: SensEcriture.DEBIT,
            description: `Fonds de caisse cycle ${cycleId}`,
            membre: { id: membreId },
            transaction: { id: transaction.id },
            cycle: { id: cycleId },
            pret: null,
            remboursement: null,
          });
          const savedFonds = ecritureFonds;

          const caisse = caisseRepo.create({
            source: SourceCaisse.FONDS_CAISSE,
            montant: cycle.fondsCaisseRetenu,
            date: await this.dateDuJour(membreId),
            ecritureComptable: savedFonds,
          });
          await caisseRepo.save(caisse);
        }
      }
    }

    // 4. Recalculer le portefeuille.
    await this.recalculerPortefeuille(membreId, manager);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Confirmation d'un retrait
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Confirme un retrait de cotisation envoyé via FedaPay Payout. Effets :
   *
   * 1. Met le statut à `reussi` et relit les frais réels (lirePayout).
   * 2. Écritures du grand livre, rattachées au cycle choisi : RETRAIT débit
   *    (montant − retenue), puis PENALITE_COTISATION ou RETENUE_COTISATION
   *    débit (retenue) + caisse de l'application.
   * 3. Cycle choisi encore en cours : fermé (décision du 17/12/2026). Ses
   *    jours non payés sont perdus, sans rattrapage ; `fermeLe` = jour de la
   *    demande. Un cycle « à venir » n'est pas touché.
   * 4. « Tout retirer » : notification RETRAIT_EFFECTUE.
   * 5. Recalculer le portefeuille.
   *
   * Le fonds de caisse n'est plus « libéré » : il appartient à l'application
   * dès son prélèvement (décision du 18/12/2026).
   */
  private async confirmerRetrait(
    transaction: Transaction,
    manager: EntityManager,
  ): Promise<void> {
    const txRepo = manager.getRepository(Transaction);

    // 1. Relire les frais réels depuis FedaPay (Payout).
    if (transaction.idFedapay) {
      try {
        const payout = await this.fedapayClient.lirePayout(
          transaction.idFedapay,
        );
        transaction.fraisFedapay = payout.fees;
      } catch (err: unknown) {
        this.logger.warn(
          `Impossible de relire les frais payout FedaPay pour tx ${transaction.id} : ${(err as Error).message}`,
        );
      }
    }
    transaction.statut = StatutTransaction.REUSSI;
    await txRepo.save(transaction);

    const membreId = transaction.membre.id;

    // 2. Écriture RETRAIT principale : montant demandé − retenue (net versé + frais).
    const cycleRetrait = transaction.cycle ?? null;
    const lienCycle = cycleRetrait ? { id: cycleRetrait.id } : null;
    const montantRetenu = transaction.montantRetenu ?? 0;
    await EcritureComptable.enregistrer(manager, {
      type: TypeEcriture.RETRAIT,
      montant: transaction.montant - montantRetenu,
      sens: SensEcriture.DEBIT,
      description: 'Retrait vers Mobile Money',
      membre: { id: membreId },
      transaction: { id: transaction.id },
      cycle: lienCycle,
      pret: null,
      remboursement: null,
    });

    // 2 bis. Pénalité (cycle en cours vidé avant d'être bouclé) ou retenue
    //        (cycle fini), figée à la demande, + ligne de caisse de
    //        l'application. Somme des deux écritures = montant demandé.
    if (montantRetenu > 0) {
      const anticipe = transaction.estAnticipe === true;
      const ecritureRetenue = await EcritureComptable.enregistrer(manager, {
        type: anticipe
          ? TypeEcriture.PENALITE_COTISATION
          : TypeEcriture.RETENUE_COTISATION,
        montant: montantRetenu,
        sens: SensEcriture.DEBIT,
        description: anticipe
          ? 'Pénalité : cycle vidé avant d’être bouclé'
          : 'Retenue : retrait sur un cycle fini',
        membre: { id: membreId },
        transaction: { id: transaction.id },
        cycle: lienCycle,
        pret: null,
        remboursement: null,
      });
      const caisseRepo = manager.getRepository(CaisseApplication);
      await caisseRepo.save(
        caisseRepo.create({
          source: anticipe
            ? SourceCaisse.PENALITE
            : SourceCaisse.RETENUE_COTISATION,
          montant: montantRetenu,
          date: await this.dateDuJour(membreId),
          ecritureComptable: ecritureRetenue,
        }),
      );
    }

    // 3. Décision du 17/12/2026 : un retrait ferme le cycle choisi s'il est
    //    encore en cours (« Tout retirer », ou retrait sur un cycle bouclé).
    //    Le jour de la DEMANDE est gardé : FedaPay peut confirmer plus tard.
    if (cycleRetrait && cycleRetrait.statut === StatutCycle.EN_COURS) {
      const jourDemande = dateLocaleISO(
        await this.paysService.fuseauDuMembre(membreId),
        transaction.dateOperation,
      );
      await this.fermerCycle(cycleRetrait.id, jourDemande, manager);
    }

    // 4. Notification du retrait total (le cycle choisi est vidé).
    if (transaction.estRetraitTotal) {
      try {
        const { symboleDevise } = await this.paysService.duMembre(membreId);
        await this.notificationService.create({
          membreId,
          type: TypeNotification.RETRAIT_EFFECTUE,
          message: `Votre retrait total de ${transaction.montant} ${symboleDevise} a été effectué avec succès.`,
        });
      } catch (err: unknown) {
        this.logger.warn(
          `Impossible d'envoyer la notification de retrait total pour le membre ${membreId} : ${(err as Error).message}`,
        );
      }
    }

    // 4. Recalculer le portefeuille.
    await this.recalculerPortefeuille(membreId, manager);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Confirmation d'un dépôt d'épargne
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Confirme un dépôt d'épargne approuvé par FedaPay. Effets :
   *
   * 1. Capture les frais estimés (mémorisés sur `transaction.fraisFedapay` à
   *    la création), puis relit les frais réels depuis FedaPay (mise à jour
   *    informative uniquement sur la transaction).
   * 2. Écriture grand livre `epargne` (crédit) du montant demandé par le
   *    membre : `transaction.montant − fraisEstimés`. Cette valeur est fixe
   *    et indépendante des frais réels renvoyés par FedaPay, ce qui garantit
   *    que l'épargne reçoit toujours exactement le montant commandé.
   * 3. Met à jour `Epargne.montant` (cache, recalculable depuis le grand
   *    livre).
   * 4. Recalcule le portefeuille (`soldeEpargne` mis à jour).
   *
   * Pas de fonds de caisse sur un dépôt d'épargne.
   */
  private async confirmerDepotEpargne(
    transaction: Transaction,
    manager: EntityManager,
  ): Promise<void> {
    const txRepo = manager.getRepository(Transaction);

    // Capturer les frais estimés AVANT de relire les frais réels FedaPay :
    // le montant épargné doit être exactement `transaction.montant − fraisEstimés`
    // (= le montant demandé par le membre), quelle que soit la valeur réelle
    // renvoyée par FedaPay. Ainsi l'épargne reçoit toujours le montant commandé,
    // et les éventuels écarts entre frais estimés et frais réels n'affectent
    // que le champ informatif `fraisFedapay` sur la transaction.
    const fraisEstimes = transaction.fraisFedapay;
    const montantEpargne = Math.max(0, transaction.montant - fraisEstimes);

    // TODO(decision) : quand les frais réels FedaPay diffèrent des frais estimés,
    // l'application absorbe l'écart (provisoire). Le montant crédité à l'épargne
    // reste toujours `transaction.montant − fraisEstimés`, indépendamment des
    // frais réels renvoyés par FedaPay. Les frais réels ne sont mis à jour que
    // sur le champ informatif `fraisFedapay` de la transaction.

    // 1. Relire les frais réels depuis FedaPay (mise à jour informative uniquement).
    if (transaction.idFedapay) {
      try {
        const fedaTx = await this.fedapayClient.lireTransaction(
          transaction.idFedapay,
        );
        transaction.fraisFedapay = fedaTx.fees;
      } catch (err: unknown) {
        this.logger.warn(
          `Impossible de relire les frais FedaPay pour la transaction épargne ${transaction.id} : ${(err as Error).message}`,
        );
      }
    }
    transaction.statut = StatutTransaction.REUSSI;
    await txRepo.save(transaction);

    const membreId = transaction.membre.id;

    if (montantEpargne > 0) {
      // 2. Écriture épargne (crédit), liée à la transaction, sans cycle ni prêt.
      await EcritureComptable.enregistrer(manager, {
        type: TypeEcriture.EPARGNE,
        montant: montantEpargne,
        sens: SensEcriture.CREDIT,
        description: 'Dépôt épargne',
        membre: { id: membreId },
        transaction: { id: transaction.id },
        cycle: null,
        pret: null,
        remboursement: null,
      });

      // 3. Mettre à jour Epargne.montant (cache du grand livre).
      if (transaction.epargne) {
        const epargneRepo = manager.getRepository(Epargne);
        const epargne = await epargneRepo.findOne({
          where: { id: transaction.epargne.id },
        });
        if (epargne) {
          epargne.montant += montantEpargne;
          // Projet retiré en entier avant l'arrivée du paiement : on le rouvre,
          // sinon l'argent crédité ne pourrait plus être retiré.
          if (epargne.statut !== StatutEpargne.ACTIVE) {
            epargne.statut = StatutEpargne.ACTIVE;
          }
          // Renseigner objectifAtteintLe la première fois que le montant
          // atteint ou dépasse l'objectif. Ce champ ne se vide jamais.
          if (
            epargne.objectifAtteintLe == null &&
            epargne.montant >= epargne.objectifMontant
          ) {
            epargne.objectifAtteintLe = new Date();
          }
          await epargneRepo.save(epargne);
        }
      }
    }

    // 4. Recalculer le portefeuille.
    await this.recalculerPortefeuille(membreId, manager);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Confirmation d'un retrait d'épargne
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Confirme un retrait d'épargne envoyé via FedaPay Payout. Effets, dans une
   * seule transaction DB :
   *
   * 1. Met le statut à `reussi` et relit les frais réels (lirePayout).
   * 2. Écriture `retrait_epargne` (débit) du montant demandé − retenue, soit
   *    le net versé + les frais de retrait (comme le retrait de cotisation, qui
   *    débite le montant demandé frais compris).
   * 3. Écriture de pénalité (si retrait anticipé, 5 %) ou de retenue (si à
   *    échéance, 2,75 %) (débit) du `montantRetenu` + ligne CaisseApplication
   *    de source correspondante, liée à cette écriture.
   * 4. Diminue `Epargne.montant` du montant demandé (`RetraitEpargne.montant`) ;
   *    si le solde tombe à 0, passe le statut à `retiree`.
   * 5. Recalcule le portefeuille.
   *
   * La somme des deux écritures = montant demandé, frais compris
   * (ex. retrait 10 000, pénalité 500, frais 100 → 9 500 + 500 ; versé 9 400).
   * On s'appuie sur `RetraitEpargne.montant` et non sur `fraisFedapay`, qui est
   * réécrit à l'étape 1 avec les frais réels FedaPay.
   * Aucune écriture n'est créée avant le succès webhook.
   */
  private async confirmerRetraitEpargne(
    transaction: Transaction,
    manager: EntityManager,
  ): Promise<void> {
    const txRepo = manager.getRepository(Transaction);

    // 1. Relire les frais réels depuis FedaPay (Payout).
    if (transaction.idFedapay) {
      try {
        const payout = await this.fedapayClient.lirePayout(
          transaction.idFedapay,
        );
        transaction.fraisFedapay = payout.fees;
      } catch (err: unknown) {
        this.logger.warn(
          `Impossible de relire les frais payout FedaPay pour la transaction épargne ${transaction.id} : ${(err as Error).message}`,
        );
      }
    }
    transaction.statut = StatutTransaction.REUSSI;
    await txRepo.save(transaction);

    const membreId = transaction.membre.id;
    const retraitEpargne = transaction.retraitEpargne;
    if (!retraitEpargne) {
      throw new Error(
        `RetraitEpargne manquant pour la transaction épargne ${transaction.id}.`,
      );
    }

    const montantRetenu = retraitEpargne.montantRetenu;
    // Montant demandé par le membre (net versé + retenue + frais de retrait).
    const montantDemande = retraitEpargne.montant;
    const estAnticipe = retraitEpargne.estAnticipe;

    const caisseRepo = manager.getRepository(CaisseApplication);

    // 2. Écriture retrait_epargne (débit, net versé + frais de retrait).
    await EcritureComptable.enregistrer(manager, {
      type: TypeEcriture.RETRAIT_EPARGNE,
      montant: montantDemande - montantRetenu,
      sens: SensEcriture.DEBIT,
      description: 'Retrait épargne',
      membre: { id: membreId },
      transaction: { id: transaction.id },
      cycle: null,
      pret: null,
      remboursement: null,
    });

    // 3. Écriture pénalité ou retenue (débit, montant_retenu) + ligne caisse.
    if (montantRetenu > 0) {
      const typeRetenue = estAnticipe
        ? TypeEcriture.PENALITE
        : TypeEcriture.RETENUE_EPARGNE;
      const sourceRetenue = estAnticipe
        ? SourceCaisse.PENALITE
        : SourceCaisse.RETENUE_EPARGNE;
      const descriptionRetenue = estAnticipe
        ? 'Pénalité : objectif non atteint'
        : 'Retenue de tenue du fonds';

      const ecritureRetenue = await EcritureComptable.enregistrer(manager, {
        type: typeRetenue,
        montant: montantRetenu,
        sens: SensEcriture.DEBIT,
        description: descriptionRetenue,
        membre: { id: membreId },
        transaction: { id: transaction.id },
        cycle: null,
        pret: null,
        remboursement: null,
      });
      const savedRetenue = ecritureRetenue;

      await caisseRepo.save(
        caisseRepo.create({
          source: sourceRetenue,
          montant: montantRetenu,
          date: await this.dateDuJour(membreId),
          ecritureComptable: savedRetenue,
        }),
      );
    }

    // 4. Diminuer Epargne.montant du montant demandé (frais compris).
    if (transaction.epargne) {
      const epargneRepo = manager.getRepository(Epargne);
      const epargne = await epargneRepo.findOne({
        where: { id: transaction.epargne.id },
      });
      if (epargne) {
        epargne.montant = Math.max(0, epargne.montant - montantDemande);
        if (epargne.montant === 0) {
          epargne.statut = StatutEpargne.RETIREE;
        }
        await epargneRepo.save(epargne);
      }
    }

    // 5. Recalculer le portefeuille.
    await this.recalculerPortefeuille(membreId, manager);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Helpers privés
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Ferme un cycle en cours après un retrait : jours non payés perdus (pas de
   * rattrapage), statut `termine`, `fermeLe` = jour de la demande. La
   * condition « encore en cours » est dans la requête.
   */
  private async fermerCycle(
    cycleId: number,
    jourDemande: string,
    manager: EntityManager,
  ): Promise<void> {
    const resultat = await manager
      .getRepository(Cycle)
      .createQueryBuilder()
      .update()
      .set({ statut: StatutCycle.TERMINE, fermeLe: jourDemande })
      .where('id = :cycleId AND statut = :statut', {
        cycleId,
        statut: StatutCycle.EN_COURS,
      })
      .execute();
    if (!resultat.affected) return;
    await manager
      .getRepository(JourCotisation)
      .createQueryBuilder()
      .update()
      .set({ statut: StatutJourCotisation.PERDU })
      .where('cycle_id = :cycleId AND statut = :statut', {
        cycleId,
        statut: StatutJourCotisation.A_PAYER,
      })
      .execute();
  }

  /** Met à jour le statut du jour avec le bon manager de transaction. */
  private async marquerPayeAvecManager(
    jour: JourCotisation,
    montant: number,
    manager: EntityManager,
  ): Promise<void> {
    const repo = manager.getRepository(JourCotisation);
    const etaitPerdu = jour.statut === StatutJourCotisation.PERDU;
    jour.montantPaye += montant;
    if (jour.montantPaye >= jour.montantDu) {
      jour.statut = etaitPerdu
        ? StatutJourCotisation.RATTRAPE
        : StatutJourCotisation.PAYE;
    }
    await repo.save(jour);
  }

  /**
   * Vérifie si le fonds de caisse doit être retenu pour ce cycle : true si
   * aucune écriture `fonds_caisse` n'existe encore pour ce cycle.
   *
   * TODO(decision) : comportement pour les cycles suivants. Provisoire : retenu
   * au premier dépôt uniquement.
   */
  private async doitRetenirFondsCaisse(
    cycleId: number,
    manager: EntityManager,
  ): Promise<boolean> {
    const count = await manager.getRepository(EcritureComptable).count({
      where: {
        type: TypeEcriture.FONDS_CAISSE,
        cycle: { id: cycleId },
      },
    });
    return count === 0;
  }

  /**
   * Recalcule le portefeuille du membre depuis le grand livre des écritures.
   *
   * - soldeCotisation = SUM(cotisation credit) − SUM(cotisation debit)
   *                     − SUM(retrait|penalite_cotisation|retenue_cotisation debit)
   *                     − SUM(fonds_caisse debit)
   *   Le fonds de caisse appartient à l'application dès son prélèvement
   *   (décision du 18/12/2026) : il n'est jamais dans le solde du membre.
   *   `liberation_fonds` n'est plus écrite (anciennes données : base remise à zéro).
   * - soldeEpargne    = SUM(epargne credit) − SUM(epargne|retrait_epargne|penalite|retenue_epargne debit)
   * - soldeBloque     = SUM(gage_bloque credit) − SUM(gage_libere|gage_preleve debit)
   */
  private async recalculerPortefeuille(
    membreId: number,
    manager: EntityManager,
  ): Promise<void> {
    const eRepo = manager.getRepository(EcritureComptable);

    const rawResult = await eRepo
      .createQueryBuilder('e')
      .select(
        `COALESCE(SUM(CASE WHEN e.type = 'cotisation' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
        'coti_credit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type = 'cotisation' AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
        'coti_debit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type IN ('retrait','fonds_caisse','penalite_cotisation','retenue_cotisation') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
        'retrait_debit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type = 'epargne' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
        'epargne_credit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type IN ('epargne','retrait_epargne','penalite','retenue_epargne') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
        'epargne_debit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type = 'gage_bloque' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
        'bloque_credit',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN e.type IN ('gage_libere','gage_preleve') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
        'bloque_debit',
      )
      .where('e.membre_id = :membreId', { membreId })
      .getRawOne<{
        coti_credit: string;
        coti_debit: string;
        retrait_debit: string;
        epargne_credit: string;
        epargne_debit: string;
        bloque_credit: string;
        bloque_debit: string;
      }>();

    const soldeCotisation = Math.max(
      0,
      Number(rawResult?.coti_credit ?? 0) -
        Number(rawResult?.coti_debit ?? 0) -
        Number(rawResult?.retrait_debit ?? 0),
    );
    const soldeEpargne = Math.max(
      0,
      Number(rawResult?.epargne_credit ?? 0) -
        Number(rawResult?.epargne_debit ?? 0),
    );
    const soldeBloque = Math.max(
      0,
      Number(rawResult?.bloque_credit ?? 0) -
        Number(rawResult?.bloque_debit ?? 0),
    );
    await manager
      .getRepository(Portefeuille)
      .update(
        { membre: { id: membreId } },
        { soldeCotisation, soldeEpargne, soldeBloque },
      );
  }
}
