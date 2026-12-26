import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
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
import { erreurLancementRetrait } from '../fedapay/paiement-direct';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { JwtRetraitPayload } from '../auth/interfaces/jwt-payload.interface';
import {
  StatutCycle,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { PaysService } from '../pays/pays.service';
import { CreerRetraitDto } from './dto/creer-retrait.dto';
import { calculerFrais } from '../depot/depot.service';
import {
  CalculRetrait,
  calculerRetraitAvecRetenue,
} from '../common/utils/retrait.util';
import { EtatCycleRetrait, etatsCyclesRetrait } from './cycles-retrait.util';
import { PlafondRetraitKycService } from '../kyc/plafond-retrait-kyc.service';

export interface ResultatRetrait {
  transaction: Transaction;
}

/** Aperçu d'un retrait de cotisation (`GET /retraits/apercu`). */
export interface ApercuRetraitCotisation {
  cycleId: number;
  montant: number;
  /** Taux en pourcentage (ex. 5 ou 2.75), lu dans ParametreSysteme. */
  tauxApplicable: number;
  /** Vrai si le membre vide son cycle en cours avant de l'avoir bouclé. */
  estAnticipe: boolean;
  /** Vrai si ce retrait fermera le cycle (cycle encore en cours). */
  fermeLeCycle: boolean;
  retenue: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

/** Cycle où il reste de l'argent (`GET /retraits/cycles`). */
export interface CycleRetirable {
  cycleId: number;
  numero: number;
  dateDebut: string;
  dateFin: string;
  statut: StatutCycle;
  estBoucle: boolean;
  /** Faux : cycle en cours non bouclé, seul « Tout retirer » est permis. */
  retraitPartielPermis: boolean;
  /** Vrai si un retrait fermera ce cycle (encore en cours). */
  fermeraLeCycle: boolean;
  fondsCaisse: number;
  disponible: number;
}

/** Demande de retrait de cotisation, commune à l'aperçu et au retrait. */
interface DemandeRetraitCycle {
  cycleId: number;
  montant?: number;
  total?: boolean;
}

/** Résultat des règles d'un retrait de cotisation sur un cycle. */
interface RetraitPrepare {
  cycle: EtatCycleRetrait;
  montant: number;
  taux: number;
  estAnticipe: boolean;
  calcul: CalculRetrait;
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
    private readonly plafondKyc: PlafondRetraitKycService,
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

  /** Somme des retraits de cotisation en attente du membre. */
  private async retraitsEnAttente(
    membreId: number,
    manager: EntityManager,
  ): Promise<number> {
    // NB : `epargne_id IS NULL` (et `groupe_id IS NULL`) isole les retraits de cotisation des retraits
    // d'épargne (même type `retrait`, mais sans effet sur la cotisation).
    const resultat = await manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .select('COALESCE(SUM(tx.montant), 0)', 'total')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
      .andWhere('tx.statut = :statut', { statut: StatutTransaction.EN_ATTENTE })
      .andWhere('tx.epargne_id IS NULL')
      .andWhere('tx.groupe_id IS NULL')
      .getRawOne<{ total: string }>();
    return Number(resultat?.total ?? 0);
  }

  /**
   * Règles d'un retrait de cotisation (décisions du 17-18/12/2026), communes
   * à l'aperçu et au retrait réel, pour que les chiffres annoncés et
   * appliqués ne divergent jamais :
   *
   * - le membre choisit un cycle ; il ne retire que l'argent de ce cycle
   *   (fonds de caisse exclu : il appartient à l'application) ;
   * - cycle fini (terminé ou bouclé) : retrait partiel ou total,
   *   `retenue_retrait_cotisation` (0 aujourd'hui) ;
   * - cycle en cours non bouclé : seulement « Tout retirer », retrait
   *   anticipé (malus du score), `penalite_retrait_cotisation` (0 depuis le
   *   17/12/2026, réglable sur le site admin).
   *
   * Pas de repli : un taux absent de ParametreSysteme fait échouer le retrait.
   */
  private async preparerRetrait(
    membreId: number,
    demande: DemandeRetraitCycle,
    portefeuille: Portefeuille,
    retraitReserve: number,
    manager: EntityManager,
  ): Promise<RetraitPrepare> {
    const aMontant = demande.montant !== undefined;
    const aTotal = demande.total === true;
    if (aMontant === aTotal) {
      throw new BadRequestException(
        'Fournissez `montant` (entier positif) ou `total: true`, pas les deux.',
      );
    }
    const cycle = (await etatsCyclesRetrait(manager, membreId)).find(
      (c) => c.cycleId === demande.cycleId,
    );
    if (!cycle) {
      throw new NotFoundException('Cycle introuvable.');
    }
    // Garde-fou : jamais plus que l'argent de cotisation du membre.
    const retirableMembre = Math.max(
      0,
      portefeuille.soldeCotisation - portefeuille.soldeBloque - retraitReserve,
    );
    const disponible = Math.min(cycle.disponible, retirableMembre);
    if (disponible === 0) {
      throw new UnprocessableEntityException(
        "Ce cycle n'a plus d'argent disponible.",
      );
    }
    if (aMontant && !cycle.estFini) {
      throw new BadRequestException(
        'Sur un cycle en cours pas encore bouclé, seul « Tout retirer » est possible.',
      );
    }
    const montant = aTotal ? disponible : demande.montant!;
    if (montant > disponible) {
      throw new UnprocessableEntityException(
        "Montant supérieur à l'argent disponible de ce cycle.",
      );
    }

    const estAnticipe = !cycle.estFini;
    const taux = await this.parametres.getNumber(
      estAnticipe
        ? 'penalite_retrait_cotisation'
        : 'retenue_retrait_cotisation',
    );
    const pourcentageFraisRetrait = await this.parametres
      .getNumber('pourcentage_frais_retrait')
      .catch(() => 0);
    return {
      cycle,
      montant,
      taux,
      estAnticipe,
      calcul: calculerRetraitAvecRetenue(
        montant,
        taux,
        pourcentageFraisRetrait,
      ),
    };
  }

  /** Cycles du membre où il reste de l'argent, le plus récent d'abord. */
  async cyclesRetirables(membreId: number): Promise<CycleRetirable[]> {
    const etats = await etatsCyclesRetrait(this.txRepo.manager, membreId);
    return etats
      .filter((e) => e.disponible > 0)
      .map((e) => ({
        cycleId: e.cycleId,
        numero: e.numero,
        dateDebut: e.dateDebut,
        dateFin: e.dateFin,
        statut: e.statut,
        estBoucle: e.estBoucle,
        retraitPartielPermis: e.estFini,
        fermeraLeCycle: e.statut === StatutCycle.EN_COURS,
        fondsCaisse: e.fondsCaisse,
        disponible: e.disponible,
      }));
  }

  /**
   * Aperçu d'un retrait de cotisation (lecture seule, sans jeton) : mêmes
   * règles et même calcul que `creer()`.
   */
  async apercu(
    membreId: number,
    demande: DemandeRetraitCycle,
  ): Promise<ApercuRetraitCotisation> {
    const manager = this.txRepo.manager;
    const portefeuille = await manager
      .getRepository(Portefeuille)
      .createQueryBuilder('p')
      .where('p.membre_id = :membreId', { membreId })
      .getOne();
    if (!portefeuille) {
      throw new UnprocessableEntityException('Portefeuille introuvable.');
    }
    const prepare = await this.preparerRetrait(
      membreId,
      demande,
      portefeuille,
      await this.retraitsEnAttente(membreId, manager),
      manager,
    );
    // Sans KYC vérifié : plafond des retraits (403 KYC_REQUIS), annoncé dès l'aperçu.
    await this.plafondKyc.verifier(manager, membreId, prepare.montant);
    return {
      cycleId: prepare.cycle.cycleId,
      montant: prepare.montant,
      tauxApplicable: prepare.taux,
      estAnticipe: prepare.estAnticipe,
      fermeLeCycle: prepare.cycle.statut === StatutCycle.EN_COURS,
      retenue: prepare.calcul.retenue,
      frais: prepare.calcul.frais,
      netEstime: Math.max(0, prepare.calcul.net),
      estRealisable: prepare.calcul.net > 0,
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
   *    b. Garde-fous : retrait en cours, fonds bloqués.
   *    c. Règles du cycle choisi (`preparerRetrait`).
   *    d. Créer la Transaction en base (statut en_attente), reliée au cycle.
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

      // b. Un seul retrait de cotisation à la fois.
      const retraitReserve = await this.retraitsEnAttente(membreId, manager);
      if (retraitReserve > 0) {
        throw new ConflictException('Un retrait est déjà en cours.');
      }

      //    TODO(decision) [prompt 7] : que faire d'un retrait total quand des
      //    gages actifs existent ? Actuellement on refuse ; à reconsidérer
      //    quand le prompt 7 (prêts) sera implémenté.
      if (aTotal && portefeuille.soldeBloque > 0) {
        throw new UnprocessableEntityException(
          'Retrait total impossible : des fonds sont bloqués comme garantie de prêt.',
        );
      }

      // c. Règles du cycle choisi, taux, frais.
      const prepare = await this.preparerRetrait(
        membreId,
        {
          cycleId: dto.cycleId,
          montant: aMontant ? dto.montant : undefined,
          total: aTotal,
        },
        portefeuille,
        retraitReserve,
        manager,
      );
      // d. Sans KYC vérifié : plafond des retraits, sous le verrou du portefeuille.
      await this.plafondKyc.verifier(manager, membreId, prepare.montant);
      const calcul = prepare.calcul;
      if (calcul.net <= 0) {
        throw new UnprocessableEntityException(
          'Montant trop faible : la retenue et les frais dépassent le montant demandé.',
        );
      }
      etat.montantDemande = prepare.montant;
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
        tauxRetenue: prepare.taux,
        estAnticipe: prepare.estAnticipe,
        cycle: { id: prepare.cycle.cycleId },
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
    let idFedapay: string;
    try {
      const resultat = await this.fedapayClient.creerEtEnvoyerPayout({
        montant: montantVerse,
        description: 'Retrait Le Refuge',
        referenceUnique: savedTx.referenceUnique,
        mode: moyen?.code,
        client: { nom: membre.nom, phone: membre.phone, pays },
      });
      idFedapay = resultat.idFedapayPayout;
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerEtEnvoyerPayout pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      savedTx.statut = StatutTransaction.ECHOUE;
      await this.txRepo.save(savedTx);
      throw erreurLancementRetrait(err);
    }
    // 5. Mettre à jour idFedapay. Hors du `try` : l'argent est parti, une
    //    erreur ici ne doit jamais déclarer le retrait échoué.
    savedTx.idFedapay = idFedapay;
    return { transaction: await this.txRepo.save(savedTx) };
  }
}
