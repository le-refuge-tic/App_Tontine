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
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { RetraitEpargne } from './entities/retrait-epargne.entity';
import { Epargne } from '../epargne/entities/epargne.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Membre } from '../membre/entities/membre.entity';
import { JetonRetraitConsomme } from '../jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { erreurLancementRetrait } from '../fedapay/paiement-direct';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import {
  StatutEpargne,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { PaysService } from '../pays/pays.service';
import type { JwtRetraitPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateRetraitEpargneDto } from './dto/create-retrait-epargne.dto';
import { objectifEstAtteint } from '../epargne/epargne.service';
import { calculerRetraitAvecRetenue } from '../common/utils/retrait.util';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { PlafondRetraitKycService } from '../kyc/plafond-retrait-kyc.service';

export interface ResultatRetraitEpargne {
  transaction: Transaction;
}

/**
 * Service des retraits d'épargne. Même sécurité que les retraits de cotisation :
 * jeton de retrait vérifié puis consommé dans la même transaction DB que la
 * création, verrou pessimiste sur l'épargne, un seul retrait d'épargne en
 * attente à la fois par membre.
 *
 * Depuis le prompt 7b, le serveur décide du taux en fonction de l'objectif :
 * - Objectif atteint (objectifAtteintLe non null OU montant ≥ objectifMontant)
 *   → retenue_epargne_echeance (2,75 %), source retenue_epargne.
 * - Objectif non atteint → penalite_epargne_anticipee (5 %), source penalite.
 *
 * La logique de date (fuseau du pays du membre, comparaison avec dateEcheance) est
 * supprimée. `estAnticipe` sur RetraitEpargne mémorise désormais l'inverse de
 * « objectif atteint » pour que la confirmation webhook choisisse le bon type
 * d'écriture (penalite vs retenue_epargne) de façon robuste, indépendamment
 * d'une évolution des paramètres entre la création et la confirmation.
 *
 * TODO(decision) : faut-il bloquer le retrait juste après le dépôt (délai
 *   de confirmation) ? Actuellement non.
 * TODO(decision) : part du fonds de caisse en cas de pénalité ?
 * TODO(decision) : arrondi du montant retenu (provisoire : entier supérieur).
 */
@Injectable()
export class RetraitEpargneService {
  private readonly logger = new Logger(RetraitEpargneService.name);

  constructor(
    @InjectRepository(RetraitEpargne)
    private readonly retraitRepo: Repository<RetraitEpargne>,
    @InjectRepository(Epargne)
    private readonly epargneRepo: Repository<Epargne>,
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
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
   * Vérifie le jeton de retrait JWT (audience `tontine-retrait`) et que le
   * `subject` correspond au membre demandeur. Retourne le `jti` pour
   * consommation. Ne consomme PAS le jeton ici.
   */
  private extraireEtVerifierJetonRetrait(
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
   * Initie un retrait d'épargne vers Mobile Money.
   *
   * Flux :
   * 1. Valider le DTO (montant XOR total).
   * 2. Vérifier et extraire le jti du jeton de retrait.
   * 3. Transaction DB avec verrou pessimiste sur l'épargne :
   *    a. Consommer le jeton (INSERT jti — contrainte unique → 401 si rejoué).
   *    b. Vérifier l'appartenance et le statut actif de l'épargne.
   *    c. Refuser si un retrait d'épargne est déjà en attente (409).
   *    d. Calculer le taux selon l'objectif, la retenue, les frais, le net.
   *    e. Créer la Transaction (retrait) + le RetraitEpargne lié.
   * 4. Appeler FedaPay Payout (montant = net versé).
   * 5. Mettre à jour idFedapay.
   */
  async creer(
    membreId: number,
    epargneId: number,
    dto: CreateRetraitEpargneDto,
  ): Promise<ResultatRetraitEpargne> {
    // 1. Valider le DTO.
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

    // 2. Vérifier le jeton (hors transaction DB).
    const { jti, expireLe } = this.extraireEtVerifierJetonRetrait(
      dto.jetonRetrait,
      membreId,
    );

    // 2 bis. Pays du membre et moyen de paiement choisi (facultatif).
    const pays = await this.paysService.duMembre(membreId);
    const moyen =
      dto.moyenPaiementId !== undefined
        ? await this.paysService.moyenDeRetrait(pays.code, dto.moyenPaiementId)
        : null;

    // 3. Transaction DB avec verrou pessimiste.
    const etat: {
      savedTx: Transaction | null;
      montantNet: number;
    } = { savedTx: null, montantNet: 0 };

    await this.txRepo.manager.transaction(async (manager) => {
      // a. Consommer le jeton dans la transaction DB.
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

      // b. Verrou sur le portefeuille du membre, AVANT celui de l'épargne
      //    (même ordre que partout ailleurs) : un retrait de cotisation et un
      //    retrait de projet simultanés ne passent pas tous les deux sous le
      //    plafond sans KYC.
      await manager
        .getRepository(Portefeuille)
        .createQueryBuilder('p')
        .setLock('pessimistic_write')
        .where('p.membre_id = :membreId', { membreId })
        .getOne();

      //    Verrou pessimiste sur l'épargne.
      const epargne = await manager
        .getRepository(Epargne)
        .createQueryBuilder('e')
        .setLock('pessimistic_write')
        .leftJoinAndSelect('e.membre', 'membre')
        .where('e.id = :epargneId', { epargneId })
        .getOne();
      if (!epargne || epargne.membre.id !== membreId) {
        throw new NotFoundException(`Épargne introuvable : ${epargneId}.`);
      }
      if (epargne.statut !== StatutEpargne.ACTIVE) {
        throw new UnprocessableEntityException(
          "Cette épargne n'est plus active.",
        );
      }

      // c. Un seul retrait d'épargne en attente par membre.
      const pendingCount = await manager
        .getRepository(Transaction)
        .createQueryBuilder('tx')
        .where('tx.membre_id = :membreId', { membreId })
        .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
        .andWhere('tx.statut = :statut', {
          statut: StatutTransaction.EN_ATTENTE,
        })
        .andWhere('tx.epargne_id IS NOT NULL')
        .getCount();
      if (pendingCount > 0) {
        throw new ConflictException("Un retrait d'épargne est déjà en cours.");
      }

      // d. Montant demandé et garde-fous.
      const montantDemande = aTotal ? epargne.montant : dto.montant!;
      if (montantDemande <= 0) {
        throw new UnprocessableEntityException(
          'Le solde de cette épargne est nul.',
        );
      }
      if (montantDemande > epargne.montant) {
        throw new UnprocessableEntityException(
          "Montant supérieur au solde de l'épargne.",
        );
      }
      // Sans KYC vérifié : plafond des retraits (cotisation et projets).
      await this.plafondKyc.verifier(manager, membreId, montantDemande);

      // Taux : objectif atteint → retenue_epargne_echeance (2,75 %) ;
      //         sinon → penalite_epargne_anticipee (5 %).
      // Aucune dépendance à la date du jour ni au fuseau horaire.
      const atteint = objectifEstAtteint(
        epargne.montant,
        epargne.objectifMontant,
        epargne.objectifAtteintLe ?? null,
      );
      // Pas de repli : un taux absent de ParametreSysteme doit faire échouer
      // le retrait plutôt que d'appliquer un taux écrit en dur.
      const taux = await this.parametres.getNumber(
        atteint ? 'retenue_epargne_echeance' : 'penalite_epargne_anticipee',
      );

      const pourcentageFraisRetrait = await this.parametres
        .getNumber('pourcentage_frais_retrait')
        .catch(() => 0);
      // Même calcul que l'aperçu (GET /epargnes/:id/apercu-retrait).
      const {
        retenue,
        frais,
        net: montantNet,
      } = calculerRetraitAvecRetenue(
        montantDemande,
        taux,
        pourcentageFraisRetrait,
      );
      if (montantNet <= 0) {
        throw new UnprocessableEntityException(
          'Montant trop faible : la retenue et les frais dépassent le montant demandé.',
        );
      }
      etat.montantNet = montantNet;

      // e. Créer la Transaction (retrait) liée à l'épargne.
      const dateStr = dateLocaleISO(pays.fuseau).replace(/-/g, '');
      const referenceUnique = `TX-${membreId}-${dateStr}-${randomUUID().slice(0, 8)}`;
      const tx = manager.getRepository(Transaction).create({
        type: TypeTransaction.RETRAIT,
        montant: montantNet,
        fraisFedapay: frais,
        referenceUnique,
        idFedapay: null,
        statut: StatutTransaction.EN_ATTENTE,
        joursCibles: null,
        estRetraitTotal: aTotal,
        epargne: { id: epargne.id },
        membre: { id: membreId },
        moyenPaiement: moyen ? { id: moyen.id } : null,
      });
      const savedTx = await manager.getRepository(Transaction).save(tx);

      // f. Créer le RetraitEpargne lié (OneToOne propriétaire).
      // `estAnticipe` vaut true si l'objectif N'est PAS atteint (pénalité 5 %)
      // et false si l'objectif est atteint (retenue 2,75 %).
      // La signification sémantique de ce champ a évolué (prompt 7b) : il
      // indique désormais « pénalité » plutôt que strictement « anticipé ».
      const retrait = manager.getRepository(RetraitEpargne).create({
        montant: montantDemande,
        tauxApplique: taux,
        montantRetenu: retenue,
        estAnticipe: !atteint,
        epargne: { id: epargne.id },
        transaction: { id: savedTx.id },
      });
      await manager.getRepository(RetraitEpargne).save(retrait);

      etat.savedTx = savedTx;
    });

    if (!etat.savedTx) {
      throw new UnprocessableEntityException(
        "Erreur interne lors de la création du retrait d'épargne.",
      );
    }
    const savedTx: Transaction = etat.savedTx;

    // 4. Appeler FedaPay Payout (montant net versé au membre).
    const membre = await this.membreRepo.findOneBy({ id: membreId });
    if (!membre) {
      throw new BadRequestException('Membre introuvable.');
    }
    let idFedapay: string;
    try {
      const resultat = await this.fedapayClient.creerEtEnvoyerPayout({
        montant: etat.montantNet,
        description: 'Retrait épargne Le Refuge',
        referenceUnique: savedTx.referenceUnique,
        mode: moyen?.code,
        client: { nom: membre.nom, phone: membre.phone, pays },
      });
      idFedapay = resultat.idFedapayPayout;
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerEtEnvoyerPayout (épargne) pour tx ${savedTx.id} : ${(err as Error).message}`,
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
