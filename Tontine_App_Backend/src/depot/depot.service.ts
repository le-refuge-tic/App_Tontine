import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Transaction } from '../transaction/entities/transaction.entity';
import {
  avecVerrouMembre,
  depotDeLaCle,
  marquerEchoue,
  rattacherFedapay,
} from '../transaction/creation-depot.util';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Membre } from '../membre/entities/membre.entity';
import { CycleService } from '../cycle/cycle.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { FedapayConfig } from '../config/configuration';
import { ConfigService } from '@nestjs/config';
import {
  StatutTransaction,
  StatutJourCotisation,
  TypeTransaction,
} from '../common/enums';
import { dateLocaleISO } from '../common/utils/dates.util';
import { construireUrlCallback } from '../common/utils/retour-paiement.util';
import { PaysService } from '../pays/pays.service';
import {
  erreurLancementPaiement,
  lancerPaiement,
  preparerPaiementDirect,
} from '../fedapay/paiement-direct';
import { CreerDepotDto } from './dto/creer-depot.dto';

/** Résultat de la création d'un dépôt. */
export interface ResultatDepot {
  transaction: Transaction;
  /**
   * URL de paiement FedaPay. Null si la demande est partie directement sur le
   * téléphone, ou si une transaction en attente a été réutilisée.
   */
  urlPaiement: string | null;
}

@Injectable()
export class DepotService {
  private readonly logger = new Logger(DepotService.name);

  constructor(
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    private readonly cycleService: CycleService,
    private readonly parametres: ParametreSystemeService,
    @Inject(FEDAPAY_CLIENT)
    private readonly fedapayClient: IFedapayClient,
    private readonly config: ConfigService,
    private readonly paysService: PaysService,
  ) {}

  /**
   * Crée un dépôt FedaPay pour le membre.
   *
   * Flux :
   * 1. Calculer les jours à payer (aujourd'hui, ou jours choisis du cycle en
   *    cours : retard dans le cycle ou paiement en avance).
   * 2. Calculer les frais (paramètre système).
   * 3. Sous le verrou du membre : réutiliser le dépôt de même clé ou en attente
   *    sur les mêmes jours (double appui, membre revenu plus tard : l'app permet
   *    d'attendre ou d'annuler), refuser un chevauchement, sinon créer la
   *    Transaction en base.
   * 4. Appeler FedaPay → mettre à jour idFedapay.
   * 5. Envoyer la demande sur le téléphone (moyen de paiement choisi), sinon
   *    générer le lien de la page de paiement.
   */
  async creer(membreId: number, dto: CreerDepotDto): Promise<ResultatDepot> {
    // Même demande renvoyée : même réponse, même si le jour est payé depuis.
    const dejaCree = await depotDeLaCle(
      this.txRepo,
      membreId,
      dto.cleIdempotence,
    );
    if (dejaCree) return { transaction: dejaCree, urlPaiement: null };

    // Pays du membre : fuseau (jour courant) et informations FedaPay.
    const pays = await this.paysService.duMembre(membreId);

    // ---- 1. Jours à payer ----
    let jourIds: number[];
    let montant: number;

    if (dto.jourIds && dto.jourIds.length > 0) {
      // Jours choisis du cycle en cours (retard ou avance) : valider et
      // calculer via CycleService.
      const resultat = await this.cycleService.verifierJoursPayables(
        dto.jourIds,
        membreId,
      );
      jourIds = resultat.jours.map((j) => j.id).sort((a, b) => a - b);
      montant = resultat.total;
    } else {
      // Dépôt du jour courant.
      const cycleEnCours = await this.cycleService.enCours(membreId);
      const aujourdhui = dateLocaleISO(pays.fuseau);
      const jourAujourdhui = cycleEnCours.jours.find(
        (j) =>
          j.datePrevue === aujourdhui &&
          j.statut === StatutJourCotisation.A_PAYER,
      );
      if (!jourAujourdhui) {
        throw new BadRequestException(
          "Aucun jour de cotisation à payer aujourd'hui.",
        );
      }
      jourIds = [jourAujourdhui.id];
      montant = jourAujourdhui.montantDu - jourAujourdhui.montantPaye;
    }

    if (montant <= 0) {
      throw new BadRequestException('Le montant à payer est nul ou négatif.');
    }

    const jourIdsTries = [...jourIds].sort((a, b) => a - b);

    // ---- 2. Frais ----
    // TODO(decision) : frais ajoutés au montant à payer ou déduits du solde ?
    //   Comportement provisoire : ajoutés au montant.
    // TODO(verifier) : tarif réel FedaPay en sandbox.
    let pourcentageFrais = 0;
    try {
      pourcentageFrais = await this.parametres.getNumber(
        'pourcentage_frais_fedapay',
      );
    } catch {
      // Paramètre absent → pas de frais.
      pourcentageFrais = 0;
    }
    const fraisFedapay = calculerFrais(montant, pourcentageFrais);
    const montantTotal = montant + fraisFedapay;

    // ---- 3. Créer la Transaction en base ----
    const dateStr = dateLocaleISO(pays.fuseau).replace(/-/g, '');
    const referenceUnique = `TX-${membreId}-${dateStr}-${randomUUID().slice(0, 8)}`;

    const membre = await this.membreRepo.findOneBy({ id: membreId });
    if (!membre) {
      throw new BadRequestException('Membre introuvable.');
    }

    const configFedapay = this.config.get<FedapayConfig>('fedapay');
    const paiement = await preparerPaiementDirect(
      dto,
      pays,
      membre.phone,
      this.paysService,
      configFedapay?.env === 'sandbox',
    );

    // Vérification et création en un seul geste (voir `avecVerrouMembre`).
    const { tx: savedTx, existant } = await avecVerrouMembre(
      this.txRepo,
      membreId,
      async (manager) => {
        const existant = await this.chercherDepotExistant(
          manager,
          membreId,
          jourIdsTries,
          dto.cleIdempotence,
        );
        if (existant) return { tx: existant, existant: true };

        const repo = manager.getRepository(Transaction);
        const tx = await repo.save(
          repo.create({
            type: TypeTransaction.DEPOT,
            montant: montantTotal,
            fraisFedapay,
            referenceUnique,
            idFedapay: null,
            statut: StatutTransaction.EN_ATTENTE,
            cleIdempotence: dto.cleIdempotence ?? null,
            joursCibles: jourIdsTries,
            membre: { id: membreId },
            moyenPaiement: paiement ? { id: paiement.moyen.id } : null,
          }),
        );
        return { tx, existant: false };
      },
    );
    if (existant) {
      this.logger.debug(
        `Dépôt déjà créé pour le membre ${membreId}, transaction ${savedTx.id}.`,
      );
      return { transaction: savedTx, urlPaiement: null };
    }

    // ---- 4. Appeler FedaPay ----
    const appPublicUrl = configFedapay?.appPublicUrl ?? '';
    const callbackUrl = construireUrlCallback(appPublicUrl, dto.urlRetour);

    let idFedapay: string;
    try {
      const resultat = await this.fedapayClient.creerTransaction({
        description: 'Cotisation Le Refuge',
        montant: montantTotal,
        callbackUrl,
        client: { nom: membre.nom, phone: membre.phone, pays },
      });
      idFedapay = resultat.idFedapay;
    } catch (err: unknown) {
      this.logger.error(
        `Erreur FedaPay creerTransaction pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, savedTx);
      throw new ServiceUnavailableException(
        'Service de paiement indisponible.',
      );
    }

    if (!(await rattacherFedapay(this.txRepo, savedTx, idFedapay))) {
      return { transaction: savedTx, urlPaiement: null };
    }

    // Log temporaire : ID de transaction interne (pour simulation de webhook).
    this.logger.log(
      `Dépôt créé : transaction interne id=${savedTx.id}, idFedaPay=${idFedapay}, montant=${montantTotal} F`,
    );

    // ---- 5. Demande sur le téléphone, ou lien de paiement ----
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
        `Erreur FedaPay lancement du paiement pour tx ${savedTx.id} : ${(err as Error).message}`,
      );
      await marquerEchoue(this.txRepo, savedTx);
      throw erreurLancementPaiement(err);
    }

    return { transaction: savedTx, urlPaiement };
  }

  /**
   * Dépôt à réutiliser au lieu d'en créer un : même clé, ou dépôt en attente sur
   * les mêmes jours. À appeler sous le verrou du membre.
   *
   * @throws ConflictException si un jour est payé, ou en attente ailleurs.
   */
  private async chercherDepotExistant(
    manager: EntityManager,
    membreId: number,
    jourIdsTries: number[],
    cle: string | undefined,
  ): Promise<Transaction | null> {
    const repo = manager.getRepository(Transaction);
    const memeCle = await depotDeLaCle(repo, membreId, cle);
    if (memeCle) return memeCle;

    const enAttente = await repo.find({
      where: {
        membre: { id: membreId },
        statut: StatutTransaction.EN_ATTENTE,
        type: TypeTransaction.DEPOT,
      },
    });
    const cibles = enAttente.map((tx) => ({
      tx,
      jours: [...(tx.joursCibles ?? [])].sort((a, b) => a - b),
    }));
    const identique = cibles.find(
      ({ jours }) => JSON.stringify(jours) === JSON.stringify(jourIdsTries),
    );
    if (identique) return identique.tx;

    if (
      cibles.some(({ jours }) => jourIdsTries.some((id) => jours.includes(id)))
    ) {
      throw new ConflictException(
        'Un ou plusieurs jours sont déjà inclus dans une transaction en cours.',
      );
    }

    // Les jours ont été lus avant le verrou : un dépôt a pu les payer depuis.
    const jours = await manager
      .getRepository(JourCotisation)
      .findBy({ id: In(jourIdsTries) });
    if (jours.some((j) => j.montantPaye >= j.montantDu)) {
      throw new ConflictException(
        'Un ou plusieurs jours viennent d’être payés.',
      );
    }
    return null;
  }
}

/**
 * Calcule les frais FedaPay selon un pourcentage.
 * @param montant  Montant de base (FCFA, entier).
 * @param pourcentage  Pourcentage (ex. 1.5 pour 1,5 %).
 */
export function calculerFrais(montant: number, pourcentage: number): number {
  return Math.round((montant * pourcentage) / 100);
}
