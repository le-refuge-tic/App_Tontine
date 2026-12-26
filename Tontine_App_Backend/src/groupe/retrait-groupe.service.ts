import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, Repository } from 'typeorm';
import { StatutTransaction, TypeTransaction } from '../common/enums';
import { ApercuRetraitDto } from '../common/dto/apercu-retrait.dto';
import { dateLocaleISO } from '../common/utils/dates.util';
import { calculerRetraitAvecRetenue } from '../common/utils/retrait.util';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { erreurLancementRetrait } from '../fedapay/paiement-direct';
import { JetonRetraitConsomme } from '../jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import { PlafondRetraitKycService } from '../kyc/plafond-retrait-kyc.service';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { PaysService } from '../pays/pays.service';
import { RetraitService } from '../retrait/retrait.service';
import { Transaction } from '../transaction/entities/transaction.entity';
import { soldeDansGroupe, verrouillerGroupe } from './argent-groupe';
import { RetraitGroupeDto } from './dto/groupe.dto';
import { verifierMembreDuGroupe } from './versement-groupe.service';

export interface ApercuRetraitGroupe {
  disponible: number;
  montant: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

/**
 * Retrait de l'argent reçu d'un groupe. La commission est déjà prise à la
 * clôture du tour : ici, seulement les frais de retrait. Même sécurité que les
 * autres retraits (jeton à usage unique, plafond sans KYC, verrou).
 */
@Injectable()
export class RetraitGroupeService {
  private readonly logger = new Logger(RetraitGroupeService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly parametres: ParametreSystemeService,
    private readonly paysService: PaysService,
    private readonly plafondKyc: PlafondRetraitKycService,
    private readonly retraitService: RetraitService,
  ) {}

  async apercu(
    groupeId: number,
    membreId: number,
    demande: ApercuRetraitDto,
  ): Promise<ApercuRetraitGroupe> {
    const manager = this.txRepo.manager;
    await verifierMembreDuGroupe(manager, groupeId, membreId);
    return this.preparer(manager, groupeId, membreId, demande);
  }

  async creer(
    groupeId: number,
    membreId: number,
    dto: RetraitGroupeDto,
  ): Promise<{ transaction: Transaction }> {
    const { jti, expireLe } =
      this.retraitService.extraireEtVerifierJetonRetrait(
        dto.jetonRetrait,
        membreId,
      );
    const [pays, membre] = await Promise.all([
      this.paysService.duMembre(membreId),
      this.membreRepo.findOneByOrFail({ id: membreId }),
    ]);
    const moyen =
      dto.moyenPaiementId !== undefined
        ? await this.paysService.moyenDeRetrait(pays.code, dto.moyenPaiementId)
        : null;

    const { tx, net } = await this.txRepo.manager.transaction(
      async (manager) => {
        try {
          await manager
            .getRepository(JetonRetraitConsomme)
            .insert({ jti, expireLe });
        } catch {
          throw new UnauthorizedException(
            'Ce jeton de retrait a déjà été utilisé.',
          );
        }
        await verifierMembreDuGroupe(manager, groupeId, membreId);
        await verrouillerGroupe(manager, groupeId, membreId);
        const { retraitEnAttente } = await soldeDansGroupe(
          manager,
          groupeId,
          membreId,
        );
        if (retraitEnAttente > 0) {
          throw new ConflictException(
            'Un retrait de ce groupe est déjà en cours.',
          );
        }
        const apercu = await this.preparer(manager, groupeId, membreId, dto);
        if (!apercu.estRealisable) {
          throw new UnprocessableEntityException(
            'Montant trop faible : les frais dépassent le montant demandé.',
          );
        }
        const repo = manager.getRepository(Transaction);
        const tx = await repo.save(
          repo.create({
            type: TypeTransaction.RETRAIT,
            montant: apercu.montant,
            fraisFedapay: apercu.frais,
            referenceUnique: `TX-${membreId}-${dateLocaleISO(pays.fuseau).replace(/-/g, '')}-${randomUUID().slice(0, 8)}`,
            idFedapay: null,
            statut: StatutTransaction.EN_ATTENTE,
            joursCibles: null,
            estRetraitTotal: dto.total === true,
            groupe: { id: groupeId },
            membre: { id: membreId },
            moyenPaiement: moyen ? { id: moyen.id } : null,
          }),
        );
        return { tx, net: apercu.netEstime };
      },
    );

    let idFedapay: string;
    try {
      ({ idFedapayPayout: idFedapay } =
        await this.fedapayClient.creerEtEnvoyerPayout({
          montant: net,
          description: 'Retrait tontine de groupe Le Refuge',
          referenceUnique: tx.referenceUnique,
          mode: moyen?.code,
          client: { nom: membre.nom, phone: membre.phone, pays },
        }));
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerEtEnvoyerPayout (groupe) pour tx ${tx.id} : ${(err as Error).message}`,
      );
      tx.statut = StatutTransaction.ECHOUE;
      await this.txRepo.save(tx);
      throw erreurLancementRetrait(err);
    }
    // Hors du `try` : l'argent est parti, une erreur ici ne doit jamais
    // déclarer le retrait échoué.
    tx.idFedapay = idFedapay;
    return { transaction: await this.txRepo.save(tx) };
  }

  /** Règles et chiffres communs à l'aperçu et au retrait. */
  private async preparer(
    manager: EntityManager,
    groupeId: number,
    membreId: number,
    demande: { montant?: number; total?: boolean },
  ): Promise<ApercuRetraitGroupe> {
    const aTotal = demande.total === true;
    if ((demande.montant !== undefined) === aTotal) {
      throw new BadRequestException(
        'Fournissez `montant` (entier positif) ou `total: true`, pas les deux.',
      );
    }
    const { disponible } = await soldeDansGroupe(manager, groupeId, membreId);
    if (disponible === 0) {
      throw new UnprocessableEntityException(
        'Tu n’as pas d’argent à retirer dans ce groupe.',
      );
    }
    const montant = aTotal ? disponible : demande.montant!;
    if (montant > disponible) {
      throw new UnprocessableEntityException(
        'Montant supérieur à ton argent dans ce groupe.',
      );
    }
    await this.plafondKyc.verifier(manager, membreId, montant);
    const { frais, net } = calculerRetraitAvecRetenue(
      montant,
      0,
      await this.parametres.getNumber('pourcentage_frais_retrait'),
    );
    return {
      disponible,
      montant,
      frais,
      netEstime: Math.max(0, net),
      estRealisable: net > 0,
    };
  }
}
