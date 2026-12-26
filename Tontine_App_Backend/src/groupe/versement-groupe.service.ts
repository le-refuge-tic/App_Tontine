import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, Repository } from 'typeorm';
import { StatutTransaction, TypeTransaction } from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { construireUrlCallback } from '../common/utils/retour-paiement.util';
import { FedapayConfig } from '../config/configuration';
import { calculerFrais, ResultatDepot } from '../depot/depot.service';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import {
  erreurLancementPaiement,
  lancerPaiement,
  preparerPaiementDirect,
} from '../fedapay/paiement-direct';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { PaysService } from '../pays/pays.service';
import {
  depotDeLaCle,
  marquerEchoue,
  rattacherFedapay,
} from '../transaction/creation-depot.util';
import { Transaction } from '../transaction/entities/transaction.entity';
import { lireEcheances, verrouillerGroupe } from './argent-groupe';
import { VersementGroupeDto } from './dto/groupe.dto';
import { StatutGroupe } from './entities/groupe.entity';
import { resteAPayer } from './repartition-groupe';

/**
 * Versement d'un membre à son groupe : tours choisis (en retard, en cours ou
 * en avance), pour toutes ses mains. Le créateur peut aussi payer à la place
 * d'un membre (décision du 26/12/2026) : retards et prochain tour seulement. Mêmes protections que les autres dépôts :
 * clé d'idempotence, et création sous verrou, sans appel à FedaPay dedans.
 */
@Injectable()
export class VersementGroupeService {
  private readonly logger = new Logger(VersementGroupeService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    private readonly parametres: ParametreSystemeService,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly config: ConfigService,
    private readonly paysService: PaysService,
  ) {}

  async creer(
    groupeId: number,
    membreId: number,
    dto: VersementGroupeDto,
  ): Promise<ResultatDepot> {
    const dejaCree = await depotDeLaCle(
      this.txRepo,
      membreId,
      dto.cleIdempotence,
    );
    if (dejaCree) return { transaction: dejaCree, urlPaiement: null };

    const [pays, membre, pourcentageFrais] = await Promise.all([
      this.paysService.duMembre(membreId),
      this.membreRepo.findOneByOrFail({ id: membreId }),
      this.parametres.getNumber('pourcentage_frais_fedapay'),
    ]);
    const configFedapay = this.config.get<FedapayConfig>('fedapay');
    const paiement = await preparerPaiementDirect(
      dto,
      pays,
      membre.phone,
      this.paysService,
      configFedapay?.env === 'sandbox',
    );

    const { tx, existant } = await this.txRepo.manager.transaction(
      async (manager) => {
        await verifierMembreDuGroupe(manager, groupeId, membreId);
        const groupe = await verrouillerGroupe(manager, groupeId, membreId);
        if (
          groupe.statut !== StatutGroupe.LANCE &&
          groupe.statut !== StatutGroupe.TERMINE
        ) {
          throw new ConflictException(
            'Ce groupe n’est pas lancé : il n’y a rien à payer.',
          );
        }
        const debiteurId = dto.pourMembreId ?? membreId;
        if (debiteurId !== membreId) {
          if (groupe.createur.id !== membreId) {
            throw new ForbiddenException(
              'Seule la personne qui a créé le groupe peut payer à la place d’un membre.',
            );
          }
          await verifierMembreDuGroupe(manager, groupeId, debiteurId);
        }
        const repo = manager.getRepository(Transaction);
        const memeCle = await depotDeLaCle(repo, membreId, dto.cleIdempotence);
        if (memeCle) return { tx: memeCle, existant: true };

        const { ids, montant } = await this.choisirEcheances(
          manager,
          groupeId,
          debiteurId,
          dto.tours,
          debiteurId !== membreId,
        );
        const enAttente = await repo.find({
          where: {
            membre: { id: membreId },
            groupe: { id: groupeId },
            type: TypeTransaction.DEPOT,
            statut: StatutTransaction.EN_ATTENTE,
          },
        });
        const identique = enAttente.find(
          (t) => t.echeancesCibles?.join(',') === ids.join(','),
        );
        if (identique) return { tx: identique, existant: true };
        if (
          enAttente.some((t) => t.echeancesCibles?.some((e) => ids.includes(e)))
        ) {
          throw new ConflictException(
            'Un de ces tours est déjà dans un paiement en cours.',
          );
        }

        const frais = calculerFrais(montant, pourcentageFrais);
        const tx = await repo.save(
          repo.create({
            type: TypeTransaction.DEPOT,
            montant: montant + frais,
            fraisFedapay: frais,
            referenceUnique: `TX-${membreId}-${dateLocaleISO(pays.fuseau).replace(/-/g, '')}-${randomUUID().slice(0, 8)}`,
            idFedapay: null,
            statut: StatutTransaction.EN_ATTENTE,
            cleIdempotence: dto.cleIdempotence ?? null,
            joursCibles: null,
            groupe: { id: groupeId },
            echeancesCibles: ids,
            membre: { id: membreId },
            moyenPaiement: paiement ? { id: paiement.moyen.id } : null,
          }),
        );
        return { tx, existant: false };
      },
    );
    if (existant) return { transaction: tx, urlPaiement: null };

    let idFedapay: string;
    try {
      ({ idFedapay } = await this.fedapayClient.creerTransaction({
        description: 'Tontine de groupe Le Refuge',
        montant: tx.montant,
        callbackUrl: construireUrlCallback(
          configFedapay?.appPublicUrl ?? '',
          dto.urlRetour,
        ),
        client: { nom: membre.nom, phone: membre.phone, pays },
      }));
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerTransaction pour tx ${tx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, tx);
      throw new ServiceUnavailableException(
        'Service de paiement indisponible.',
      );
    }
    if (!(await rattacherFedapay(this.txRepo, tx, idFedapay))) {
      return { transaction: tx, urlPaiement: null };
    }

    try {
      const urlPaiement = await lancerPaiement(
        this.fedapayClient,
        idFedapay,
        paiement,
        pays,
      );
      return { transaction: tx, urlPaiement };
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay lancement du paiement pour tx ${tx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, tx);
      throw erreurLancementPaiement(err);
    }
  }

  /**
   * Échéances du débiteur pour ces tours, et ce qu'il reste à y payer.
   * `parLeCreateur` : payées par le créateur du groupe à sa place.
   */
  private async choisirEcheances(
    manager: EntityManager,
    groupeId: number,
    debiteurId: number,
    tours: number[],
    parLeCreateur: boolean,
  ): Promise<{ ids: number[]; montant: number }> {
    const echeances = await lireEcheances(manager, groupeId);
    const dues = echeances.filter(
      (e) => e.debiteurId === debiteurId && resteAPayer(e) > 0,
    );
    const regle = tours.find((n) => !dues.some((e) => e.numeroTour === n));
    if (regle !== undefined) {
      throw new BadRequestException(
        parLeCreateur
          ? `Ce membre n’a rien à payer pour le tour ${regle}.`
          : `Tu n’as rien à payer pour le tour ${regle}.`,
      );
    }
    const visees = dues.filter((e) => tours.includes(e.numeroTour));
    if (parLeCreateur) {
      const prochain = echeances.find((e) => !e.tourCloture)?.numeroTour;
      if (visees.some((e) => !e.tourCloture && e.numeroTour !== prochain)) {
        throw new BadRequestException(
          'Pour un autre membre, tu peux payer ses retards et le prochain tour, pas les suivants.',
        );
      }
      // Sa propre cagnotte : payer pour lui reviendrait à lui donner l'argent.
      if (visees.some((e) => e.creancierId === debiteurId)) {
        throw new BadRequestException(
          'C’est le tour de ce membre : sa part lui revient, tu n’as pas à la payer.',
        );
      }
    }
    return {
      ids: visees.map((e) => e.id).sort((a, b) => a - b),
      montant: visees.reduce((s, e) => s + resteAPayer(e), 0),
    };
  }
}

/** 404 si le groupe n'existe pas ou si le membre n'en fait pas partie. */
export async function verifierMembreDuGroupe(
  manager: EntityManager,
  groupeId: number,
  membreId: number,
): Promise<void> {
  const [presence] = await manager.query<unknown[]>(
    `SELECT 1 FROM adhesions_groupe
      WHERE groupe_id = $1 AND membre_id = $2 AND quitte_le IS NULL`,
    [groupeId, membreId],
  );
  if (!presence) throw new NotFoundException('Groupe introuvable.');
}
