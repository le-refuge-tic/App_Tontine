/**
 * Intégrité des dépôts, sur une VRAIE base PostgreSQL : verrous, confirmations
 * simultanées, paiements tardifs. Les faux repositories des tests unitaires ne
 * peuvent pas vérifier cela.
 *
 * Base jetable uniquement (jamais Neon) : l'adresse est fixée à 127.0.0.1:55432.
 *   docker run -d --rm --name tontine_test_pg -e POSTGRES_PASSWORD=test \
 *     -e POSTGRES_DB=tontine_test -p 55432:5432 postgres:18-alpine
 *   npm run test:integrite
 */
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import {
  SensEcriture,
  StatutCycle,
  StatutSouscription,
  StatutTransaction,
  TypeEcriture,
  TypeNotification,
  TypeTransaction,
} from '../src/common/enums';
import { CycleService } from '../src/cycle/cycle.service';
import { Cycle } from '../src/cycle/entities/cycle.entity';
import { DepotService } from '../src/depot/depot.service';
import { EcritureComptable } from '../src/ecriture-comptable/entities/ecriture-comptable.entity';
import { Epargne } from '../src/epargne/entities/epargne.entity';
import { EpargneService } from '../src/epargne/epargne.service';
import { FedapayClientFaux } from '../src/fedapay/fedapay-client.faux';
import { JourCotisation } from '../src/jour-cotisation/entities/jour-cotisation.entity';
import { Membre } from '../src/membre/entities/membre.entity';
import { Notification } from '../src/notification/entities/notification.entity';
import { NotificationService } from '../src/notification/notification.service';
import { ParametreSystemeService } from '../src/parametre-systeme/parametre-systeme.service';
import { paysServiceFaux } from '../src/pays/pays-service.faux';
import { PaysService } from '../src/pays/pays.service';
import { Portefeuille } from '../src/portefeuille/entities/portefeuille.entity';
import { PortefeuilleService } from '../src/portefeuille/portefeuille.service';
import { Souscription } from '../src/souscription/entities/souscription.entity';
import { SouscriptionService } from '../src/souscription/souscription.service';
import { Transaction } from '../src/transaction/entities/transaction.entity';
import { TransactionService } from '../src/transaction/transaction.service';
import { WebhookFedapay } from '../src/webhook-fedapay/entities/webhook-fedapay.entity';
import { WebhookFedapayService } from '../src/webhook-fedapay/webhook-fedapay.service';
import { JwtService } from '@nestjs/jwt';
import { RetraitService } from '../src/retrait/retrait.service';
import type { PlafondRetraitKycService } from '../src/kyc/plafond-retrait-kyc.service';

/** Le plafond sans KYC a ses propres tests (`kyc.integrite-spec.ts`). */
const sansPlafondKyc = {
  verifier: () => Promise.resolve(),
} as unknown as PlafondRetraitKycService;
import { JetonRetraitConsomme } from '../src/jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import { ScoreService } from '../src/score/score.service';
import { ScoreFiabilite } from '../src/score/entities/score-fiabilite.entity';
import type { DonneesScore } from '../src/score/calcul-score';

const MISE = 500;

describe('Intégrité des dépôts (PostgreSQL)', () => {
  let ds: DataSource;
  let fedapay: FedapayClientFaux;
  let service: TransactionService;
  let compteur = 0;

  beforeAll(async () => {
    ds = new DataSource({
      ...buildDataSourceOptions({
        host: '127.0.0.1',
        port: 55432,
        user: 'postgres',
        password: 'test',
        database: 'tontine_test',
      }),
      migrations: [__dirname + '/../src/database/migrations/*.ts'],
    });
    await ds.initialize();
    await ds.runMigrations();
  });

  afterAll(() => ds.destroy());

  beforeEach(() => {
    fedapay = new FedapayClientFaux();
    service = new TransactionService(
      ds.getRepository(Transaction),
      fedapay,
      new NotificationService(ds.getRepository(Notification)),
      paysServiceFaux as PaysService,
    );
    jest.spyOn(service['logger'], 'warn').mockImplementation();
    jest.spyOn(service['logger'], 'error').mockImplementation();
  });

  /** Insère une ligne et renvoie son identifiant. */
  async function inserer(sql: string, valeurs: unknown[]): Promise<number> {
    const lignes: { id: number }[] = await ds.query(
      `${sql} RETURNING id`,
      valeurs,
    );
    return lignes[0].id;
  }

  /** Membre avec portefeuille vide, cycle en cours et 3 jours à payer. */
  async function creerMembre(): Promise<{ membreId: number; jours: number[] }> {
    compteur += 1;
    const phone = `${Date.now()}${compteur}`.slice(-15);
    const membreId = await inserer(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ('Test', $1, 'x', 'BJ')`,
      [phone],
    );
    await inserer(`INSERT INTO portefeuilles (membre_id) VALUES ($1)`, [
      membreId,
    ]);
    return { membreId, jours: await ajouterCycle(membreId) };
  }

  /** Nouveau cycle en cours (3 jours à payer) sur la souscription active, créée au besoin. */
  async function ajouterCycle(membreId: number): Promise<number[]> {
    const [active] = await ds.query<{ id: number }[]>(
      `SELECT id FROM souscriptions WHERE membre_id = $1 AND statut = 'active'`,
      [membreId],
    );
    const souscriptionId =
      active?.id ??
      (await inserer(
        `INSERT INTO souscriptions (mise_base, regularite, date_demarrage, membre_id)
         VALUES ($1, (enum_range(NULL::souscriptions_regularite_enum))[1], '2026-12-01', $2)`,
        [MISE, membreId],
      ));
    const cycleId = await inserer(
      `INSERT INTO cycles (numero, mise_base, regularite, date_debut, date_fin, fonds_caisse_retenu, souscription_id)
       VALUES ((SELECT COALESCE(MAX(numero), 0) + 1 FROM cycles WHERE souscription_id = $2),
               $1, (enum_range(NULL::cycles_regularite_enum))[1], '2026-12-01', '2026-12-31', $1, $2)`,
      [MISE, souscriptionId],
    );
    const jours: number[] = [];
    for (const n of [1, 2, 3]) {
      jours.push(
        await inserer(
          `INSERT INTO jours_cotisation (numero_jour, date_prevue, montant_du, cycle_id) VALUES ($1, $2, $3, $4)`,
          [n, `2026-12-0${n}`, MISE, cycleId],
        ),
      );
    }
    return jours;
  }

  async function creerDepot(
    membreId: number,
    cible: { jours: number[] } | { epargneId: number },
    statut = StatutTransaction.EN_ATTENTE,
    montant = MISE,
  ): Promise<number> {
    compteur += 1;
    const repo = ds.getRepository(Transaction);
    const tx = await repo.save(
      repo.create({
        type: TypeTransaction.DEPOT,
        montant,
        referenceUnique: `T-${Date.now()}-${compteur}`,
        idFedapay: `${Date.now()}${compteur}`,
        statut,
        joursCibles: 'jours' in cible ? cible.jours : null,
        epargne: 'epargneId' in cible ? { id: cible.epargneId } : null,
        membre: { id: membreId },
      }),
    );
    return tx.id;
  }

  const creerProjet = (membreId: number, statut = 'active') =>
    inserer(
      `INSERT INTO epargnes (montant, statut, nom, objectif_montant, membre_id) VALUES (0, $1, 'Moto', 100000, $2)`,
      [statut, membreId],
    );

  const confirmer = (id: number) =>
    ds.transaction((m) => service.confirmer(id, m));

  const soldes = (membreId: number) =>
    ds
      .getRepository(Portefeuille)
      .findOneByOrFail({ membre: { id: membreId } });

  /**
   * Cotisations créditées au grand livre (fonds de caisse non déduit) : ce que
   * vérifient les tests « crédité une seule fois ». Le solde du membre, lui,
   * ne contient plus le fonds de caisse (décision du 18/12/2026).
   */
  const cotise = async (membreId: number) =>
    (await ecritures(membreId, TypeEcriture.COTISATION)).reduce(
      (s, e) => s + (e.sens === SensEcriture.CREDIT ? e.montant : -e.montant),
      0,
    );

  const ecritures = (membreId: number, type: TypeEcriture) =>
    ds
      .getRepository(EcritureComptable)
      .findBy({ membre: { id: membreId }, type });

  const statutDe = async (id: number) =>
    (await ds.getRepository(Transaction).findOneByOrFail({ id })).statut;

  describe('une confirmation ne compte qu’une fois', () => {
    it('même dépôt confirmé 5 fois en même temps : un seul crédit', async () => {
      const { membreId, jours } = await creerMembre();
      const id = await creerDepot(membreId, { jours: [jours[0]] });
      await Promise.all([1, 2, 3, 4, 5].map(() => confirmer(id)));
      expect(await cotise(membreId)).toBe(MISE);
      expect(await ecritures(membreId, TypeEcriture.COTISATION)).toHaveLength(
        1,
      );
    });
  });

  describe('dépôts différents confirmés en même temps', () => {
    it('cotisation : soldes exacts et un seul fonds de caisse par cycle', async () => {
      for (let essai = 0; essai < 5; essai++) {
        const { membreId, jours } = await creerMembre();
        const ids: number[] = [];
        for (const j of jours) {
          ids.push(await creerDepot(membreId, { jours: [j] }));
        }
        await Promise.all(ids.map(confirmer));
        expect(await cotise(membreId)).toBe(3 * MISE);
        expect(
          await ecritures(membreId, TypeEcriture.FONDS_CAISSE),
        ).toHaveLength(1);
      }
    });

    it('projet : le montant du projet additionne tous les dépôts', async () => {
      for (let essai = 0; essai < 5; essai++) {
        const { membreId } = await creerMembre();
        const epargneId = await creerProjet(membreId);
        const ids: number[] = [];
        for (const montant of [1000, 2000, 3000]) {
          ids.push(
            await creerDepot(
              membreId,
              { epargneId },
              StatutTransaction.EN_ATTENTE,
              montant,
            ),
          );
        }
        await Promise.all(ids.map(confirmer));
        const projet = await ds
          .getRepository(Epargne)
          .findOneByOrFail({ id: epargneId });
        expect(projet.montant).toBe(6000);
        expect((await soldes(membreId)).soldeEpargne).toBe(6000);
      }
    });
  });

  const notifications = (membreId: number) =>
    ds.getRepository(Notification).findBy({
      membre: { id: membreId },
      type: TypeNotification.DEPOT_CONFIRME,
    });

  describe('paiement tardif', () => {
    it('annulé, jours repayés, puis 1er paiement validé : tout est crédité et notifié', async () => {
      const { membreId, jours } = await creerMembre();
      const ancien = await creerDepot(membreId, { jours: [jours[0]] });
      const annule = await service.annuler(ancien, membreId);
      expect(annule.statut).toBe(StatutTransaction.ANNULE);
      expect(await cotise(membreId)).toBe(0);

      await confirmer(await creerDepot(membreId, { jours: [jours[0]] }));
      expect(await notifications(membreId)).toHaveLength(0);

      // Deux fois : un paiement tardif rejoué ne crédite pas deux fois.
      await Promise.all([confirmer(ancien), confirmer(ancien)]);
      expect(await statutDe(ancien)).toBe(StatutTransaction.REUSSI);
      expect(await cotise(membreId)).toBe(2 * MISE);
      expect(await notifications(membreId)).toHaveLength(1);
    });

    it('projet retiré entre-temps : rouvert, argent disponible', async () => {
      const { membreId } = await creerMembre();
      const epargneId = await creerProjet(membreId, 'retiree');
      const id = await creerDepot(
        membreId,
        { epargneId },
        StatutTransaction.ANNULE,
        2000,
      );
      await confirmer(id);
      const projet = await ds
        .getRepository(Epargne)
        .findOneByOrFail({ id: epargneId });
      expect(projet.statut).toBe('active');
      expect(projet.montant).toBe(2000);
    });

    it('notification impossible : l’argent est crédité quand même', async () => {
      const { membreId, jours } = await creerMembre();
      const id = await creerDepot(
        membreId,
        { jours: [jours[0]] },
        StatutTransaction.ANNULE,
      );
      await ds.query(
        `ALTER TABLE notifications ADD CONSTRAINT panne CHECK (type <> 'depot_confirme') NOT VALID`,
      );
      try {
        await confirmer(id);
      } finally {
        await ds.query(`ALTER TABLE notifications DROP CONSTRAINT panne`);
      }
      expect(await cotise(membreId)).toBe(MISE);
      expect(await notifications(membreId)).toHaveLength(0);
    });
    it('dépôt refusé puis payé au 2e essai : crédité', async () => {
      const { membreId, jours } = await creerMembre();
      const id = await creerDepot(
        membreId,
        { jours: [jours[0]] },
        StatutTransaction.ECHOUE,
      );
      await confirmer(id);
      expect(await statutDe(id)).toBe(StatutTransaction.REUSSI);
      expect(await cotise(membreId)).toBe(MISE);
    });

    it('mêmes jours payés deux fois en même temps : jour payé une fois, argent crédité en entier', async () => {
      for (let essai = 0; essai < 5; essai++) {
        const { membreId, jours } = await creerMembre();
        const a = await creerDepot(membreId, { jours: [jours[0]] });
        const b = await creerDepot(membreId, { jours: [jours[0]] });
        await Promise.all([confirmer(a), confirmer(b)]);
        const jour = await ds
          .getRepository(JourCotisation)
          .findOneByOrFail({ id: jours[0] });
        expect(jour.montantPaye).toBe(MISE);
        expect(await cotise(membreId)).toBe(2 * MISE);
      }
    });
  });

  it('annulation et confirmation en même temps : l’argent est toujours crédité', async () => {
    for (let essai = 0; essai < 10; essai++) {
      const { membreId, jours } = await creerMembre();
      const id = await creerDepot(membreId, { jours: [jours[0]] });
      await Promise.all([service.annuler(id, membreId), confirmer(id)]);
      expect(await statutDe(id)).toBe(StatutTransaction.REUSSI);
      expect(await cotise(membreId)).toBe(MISE);
    }
  });

  it('webhook : refus, puis paiement, puis refus en retard → crédité une fois', async () => {
    const { membreId, jours } = await creerMembre();
    const id = await creerDepot(membreId, { jours: [jours[0]] });
    const { idFedapay } = await ds
      .getRepository(Transaction)
      .findOneByOrFail({ id });
    const webhook = new WebhookFedapayService(
      ds.getRepository(WebhookFedapay),
      ds.getRepository(Transaction),
      service,
      fedapay,
    );
    for (const methode of ['warn', 'log', 'debug', 'error'] as const) {
      jest.spyOn(webhook['logger'], methode).mockImplementation();
    }
    const recevoir = (name: string) => {
      jest
        .spyOn(fedapay, 'verifierSignatureWebhook')
        .mockReturnValue({ name, object: {} });
      return webhook.traiter(
        Buffer.from(JSON.stringify({ name, entity: { id: idFedapay } })),
        'signature',
      );
    };

    await recevoir('transaction.declined');
    expect(await statutDe(id)).toBe(StatutTransaction.ECHOUE);
    await recevoir('transaction.approved');
    await recevoir('transaction.approved');
    await recevoir('transaction.transferred');
    await recevoir('transaction.canceled');
    expect(await statutDe(id)).toBe(StatutTransaction.REUSSI);
    expect(await cotise(membreId)).toBe(MISE);
  });

  it('tâche automatique : dépôt annulé mais payé chez FedaPay → crédité', async () => {
    const { membreId, jours } = await creerMembre();
    const id = await creerDepot(
      membreId,
      { jours: [jours[0]] },
      StatutTransaction.ANNULE,
    );
    fedapay.definirStatut('approved');
    await service.verifierDepotsFermes();
    expect(await statutDe(id)).toBe(StatutTransaction.REUSSI);
    expect(await cotise(membreId)).toBe(MISE);
  });

  it('dépôt jamais transmis à FedaPay : fermé après 15 minutes', async () => {
    const { membreId, jours } = await creerMembre();
    const vieux = await creerDepot(membreId, { jours: [jours[0]] });
    const recent = await creerDepot(membreId, { jours: [jours[1]] });
    await ds.query(
      `UPDATE transactions SET id_fedapay = NULL WHERE id = ANY($1)`,
      [[vieux, recent]],
    );
    await ds.query(
      `UPDATE transactions SET date_operation = now() - interval '20 minutes' WHERE id = $1`,
      [vieux],
    );
    await service.verifierDepotsEnAttente();
    expect(await statutDe(vieux)).toBe(StatutTransaction.ECHOUE);
    expect(await statutDe(recent)).toBe(StatutTransaction.EN_ATTENTE);
  });

  it('un retrait échoué n’est jamais confirmé', async () => {
    const { membreId } = await creerMembre();
    const id = await creerDepot(
      membreId,
      { jours: [] },
      StatutTransaction.ECHOUE,
    );
    await ds
      .getRepository(Transaction)
      .update(id, { type: TypeTransaction.RETRAIT });
    await confirmer(id);
    expect(await statutDe(id)).toBe(StatutTransaction.ECHOUE);
    expect(await ecritures(membreId, TypeEcriture.RETRAIT)).toHaveLength(0);
  });

  describe('création : deux demandes identiques en même temps (réveil du serveur, double appui)', () => {
    let depots: DepotService;
    let projets: EpargneService;
    let demandes: jest.SpyInstance;
    let compteurFedapay = Date.now();

    beforeEach(() => {
      // Chaque transaction FedaPay a son identifiant, comme en réel.
      jest.spyOn(fedapay, 'creerTransaction').mockImplementation(() =>
        Promise.resolve({
          idFedapay: `F${(compteurFedapay += 1)}`,
          statut: 'pending',
        }),
      );
      demandes = jest.spyOn(fedapay, 'envoyerDemandePaiement');
      const parametres = {
        getNumber: (cle: string) =>
          Promise.resolve(cle === 'epargne_minimale' ? 1 : 0),
      } as unknown as ParametreSystemeService;
      const config = {
        get: () => ({ appPublicUrl: 'https://exemple.com', env: 'sandbox' }),
      } as unknown as ConfigService;
      const cycles = {
        verifierJoursPayables: async (ids: number[]) => {
          const jours = await ds
            .getRepository(JourCotisation)
            .findBy(ids.map((id) => ({ id })));
          return {
            jours,
            total: jours.reduce((t, j) => t + j.montantDu, 0),
          };
        },
      } as unknown as CycleService;
      depots = new DepotService(
        ds.getRepository(Transaction),
        ds.getRepository(Membre),
        cycles,
        parametres,
        fedapay,
        config,
        paysServiceFaux as PaysService,
      );
      projets = new EpargneService(
        ds.getRepository(Epargne),
        ds.getRepository(Transaction),
        ds.getRepository(Membre),
        fedapay,
        parametres,
        config,
        paysServiceFaux as PaysService,
        sansPlafondKyc,
      );
      jest.spyOn(depots['logger'], 'log').mockImplementation();
      jest.spyOn(depots['logger'], 'debug').mockImplementation();
      jest.spyOn(projets['logger'], 'log').mockImplementation();
    });

    const paiement = { moyenPaiementId: 1, telephonePaiement: '64000001' };

    it('cotisation : un seul dépôt, une seule demande sur le téléphone', async () => {
      const { membreId, jours } = await creerMembre();
      const dto = { jourIds: [jours[0]], ...paiement };
      const resultats = await Promise.all(
        [1, 2, 3].map(() => depots.creer(membreId, dto)),
      );
      expect(new Set(resultats.map((r) => r.transaction.id)).size).toBe(1);
      expect(demandes).toHaveBeenCalledTimes(1);
    });

    it('dépôt sur un projet : un seul dépôt, une seule demande', async () => {
      const { membreId } = await creerMembre();
      const epargneId = await creerProjet(membreId);
      const dto = { montant: 2000, ...paiement };
      const resultats = await Promise.all(
        [1, 2, 3].map(() => projets.ajouterDepot(membreId, epargneId, dto)),
      );
      expect(new Set(resultats.map((r) => r.transaction.id)).size).toBe(1);
      expect(demandes).toHaveBeenCalledTimes(1);
    });

    it('projet payé, réponse perdue, même demande renvoyée : pas de 2e paiement', async () => {
      const { membreId } = await creerMembre();
      const dto = {
        nom: 'Moto',
        montantInitial: 2000,
        objectifMontant: 50000,
        cleIdempotence: `cle-${membreId}-reponse-perdue`,
        ...paiement,
      };
      const premier = await projets.creer(membreId, dto);
      await confirmer(premier.transaction.id);

      const second = await projets.creer(membreId, dto);
      expect(second.epargne.id).toBe(premier.epargne.id);
      expect(second.epargne.montant).toBe(2000);
      expect(second.transaction.statut).toBe(StatutTransaction.REUSSI);
      expect(demandes).toHaveBeenCalledTimes(1);
    });

    it('cotisation payée pendant qu’une autre demande arrive : pas de 2e paiement', async () => {
      for (let essai = 0; essai < 10; essai++) {
        const { membreId, jours } = await creerMembre();
        const dto = { jourIds: [jours[0]], ...paiement };
        const { transaction } = await depots.creer(membreId, dto);
        demandes.mockClear();
        await Promise.allSettled([
          confirmer(transaction.id),
          depots.creer(membreId, dto),
        ]);
        expect(demandes).not.toHaveBeenCalled();
        expect(await cotise(membreId)).toBe(MISE);
      }
    });

    it('30 membres en même temps : aucun blocage', async () => {
      const membres = await Promise.all(
        Array.from({ length: 30 }, () => creerMembre()),
      );
      await Promise.all(
        membres.map(({ membreId, jours }) =>
          depots.creer(membreId, { jourIds: [jours[0]], ...paiement }),
        ),
      );
      expect(demandes).toHaveBeenCalledTimes(30);
    });

    it('nouveau projet : un seul projet, une seule demande', async () => {
      const { membreId } = await creerMembre();
      const dto = {
        nom: 'Moto',
        montantInitial: 2000,
        objectifMontant: 50000,
        ...paiement,
      };
      const resultats = await Promise.all(
        [1, 2, 3].map(() => projets.creer(membreId, dto)),
      );
      expect(new Set(resultats.map((r) => r.epargne.id)).size).toBe(1);
      expect(demandes).toHaveBeenCalledTimes(1);
    });
  });

  describe('retraits par cycle et fonds de caisse (décisions du 17-18/12/2026)', () => {
    const portefeuille = (membreId: number) =>
      new PortefeuilleService(
        ds.getRepository(Portefeuille),
        ds.getRepository(Transaction),
      ).trouverMoi(membreId);

    /** Vrai RetraitService : seuls l'aperçu et la liste des cycles servent ici. */
    const retraits = () =>
      new RetraitService(
        ds.getRepository(Transaction),
        ds.getRepository(Membre),
        ds.getRepository(Portefeuille),
        ds.getRepository(EcritureComptable),
        ds.getRepository(JetonRetraitConsomme),
        fedapay,
        {
          getNumber: (cle: string) =>
            cle === 'pourcentage_frais_retrait'
              ? Promise.reject(new Error('absent'))
              : Promise.resolve(0),
        } as unknown as ParametreSystemeService,
        new JwtService(),
        paysServiceFaux as PaysService,
        sansPlafondKyc,
      );

    const cycleDuJour = async (jourId: number) =>
      (
        await ds.query<{ cycle_id: number }[]>(
          `SELECT cycle_id FROM jours_cotisation WHERE id = $1`,
          [jourId],
        )
      )[0].cycle_id;

    /** Retrait sur un cycle, confirmé comme par FedaPay. */
    async function retirer(
      membreId: number,
      cycleId: number,
      montant: number,
      total = false,
      estAnticipe = false,
    ) {
      const id = await creerDepot(
        membreId,
        { jours: [] },
        StatutTransaction.EN_ATTENTE,
        montant,
      );
      await ds.getRepository(Transaction).update(id, {
        type: TypeTransaction.RETRAIT,
        estRetraitTotal: total,
        estAnticipe,
        cycle: { id: cycleId },
      });
      await confirmer(id);
    }

    const cycle = (cycleId: number) =>
      ds.getRepository(Cycle).findOneByOrFail({ id: cycleId });

    const statutsJours = async (cycleId: number) =>
      (
        await ds.query<{ statut: string }[]>(
          `SELECT statut FROM jours_cotisation WHERE cycle_id = $1 ORDER BY numero_jour`,
          [cycleId],
        )
      ).map((j) => j.statut);

    it('le fonds de caisse sort du solde du membre dès le premier dépôt', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours }));
      expect(await portefeuille(membreId)).toMatchObject({
        soldeCotisation: 2 * MISE,
        fondsCaisseRetenu: MISE,
        retirable: 2 * MISE,
      });
      expect(
        (await ecritures(membreId, TypeEcriture.FONDS_CAISSE)).map(
          (e) => e.montant,
        ),
      ).toEqual([MISE]);
    });

    it('cycle en cours non bouclé : seul « Tout retirer », qui le vide et le ferme', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours: jours.slice(0, 2) }));
      const cycleId = await cycleDuJour(jours[0]);

      await expect(
        retraits().apercu(membreId, { cycleId, montant: 100 }),
      ).rejects.toThrow('seul « Tout retirer »');
      expect(
        await retraits().apercu(membreId, { cycleId, total: true }),
      ).toMatchObject({ montant: MISE, estAnticipe: true, fermeLeCycle: true });

      await retirer(membreId, cycleId, MISE, true, true);
      const ferme = await cycle(cycleId);
      expect(ferme.statut).toBe('termine');
      expect(ferme.fermeLe).not.toBeNull();
      expect(await statutsJours(cycleId)).toEqual(['paye', 'paye', 'perdu']);
      expect(await portefeuille(membreId)).toMatchObject({
        soldeCotisation: 0,
        fondsCaisseRetenu: 0,
        retirable: 0,
      });
      expect(await retraits().cyclesRetirables(membreId)).toEqual([]);
    });

    it('cycle en cours bouclé : retrait partiel permis, le cycle se ferme, le reste reste retirable', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours }));
      const cycleId = await cycleDuJour(jours[0]);
      expect(
        await retraits().apercu(membreId, { cycleId, montant: 300 }),
      ).toMatchObject({ estAnticipe: false, fermeLeCycle: true });

      await retirer(membreId, cycleId, 300);
      expect((await cycle(cycleId)).statut).toBe('termine');
      expect(await retraits().cyclesRetirables(membreId)).toEqual([
        expect.objectContaining({
          cycleId,
          disponible: 2 * MISE - 300,
          retraitPartielPermis: true,
          fermeraLeCycle: false,
        }),
      ]);
    });

    it('retrait partiel sur un cycle fini : le cycle en cours continue', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours }));
      const cycle1 = await cycleDuJour(jours[0]);
      await ds
        .getRepository(Cycle)
        .update(cycle1, { statut: StatutCycle.TERMINE });
      const jours2 = await ajouterCycle(membreId);
      await confirmer(
        await creerDepot(membreId, { jours: jours2.slice(0, 2) }),
      );
      const cycle2 = await cycleDuJour(jours2[0]);

      await retirer(membreId, cycle1, 300);
      expect((await cycle(cycle2)).statut).toBe('en_cours');
      expect(
        (await retraits().cyclesRetirables(membreId)).map((c) => [
          c.cycleId,
          c.disponible,
        ]),
      ).toEqual([
        [cycle2, MISE],
        [cycle1, 2 * MISE - 300],
      ]);
      expect(await portefeuille(membreId)).toMatchObject({
        soldeCotisation: 3 * MISE - 300,
        fondsCaisseRetenu: 2 * MISE,
        retirable: 3 * MISE - 300,
      });
    });

    it('« Tout retirer » le cycle en cours avec un cycle réservé : le suivant démarre quand même', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours: jours.slice(0, 2) }));
      const cycleId = await cycleDuJour(jours[0]);
      const cycle2 = await inserer(
        `INSERT INTO cycles (numero, mise_base, regularite, date_debut, date_fin, fonds_caisse_retenu, souscription_id, statut)
         SELECT 2, $1, c.regularite, '2026-12-02', '2099-12-31', $1, c.souscription_id, 'a_venir'
           FROM cycles c WHERE c.id = $2`,
        [MISE, cycleId],
      );

      await retirer(membreId, cycleId, MISE, true, true);
      expect((await cycle(cycleId)).statut).toBe('termine');
      expect((await cycle(cycle2)).statut).toBe('a_venir');

      // Le jour venu, la vraie tâche horaire démarre le cycle réservé.
      const souscriptions = {
        trouverActive: () =>
          ds.getRepository(Souscription).findOneByOrFail({
            membre: { id: membreId },
            statut: StatutSouscription.ACTIVE,
          }),
      } as unknown as SouscriptionService;
      const cycles = new CycleService(
        ds.getRepository(Cycle),
        ds.getRepository(JourCotisation),
        souscriptions,
        paysServiceFaux as PaysService,
        {
          getNumber: () => Promise.resolve(2),
        } as unknown as ParametreSystemeService,
      );
      // Un autre membre, avec son propre cycle en cours : jamais mélangé.
      const autre = await creerMembre();
      const cycleAutre = await cycleDuJour(autre.jours[0]);
      expect((await cycles.prochain(membreId))?.id).toBe(cycle2);
      expect(await cycles.prochain(autre.membreId)).toBeNull();

      await cycles.cloturerEchus();
      expect((await cycles.enCours(membreId)).id).toBe(cycle2);
      expect(await cycles.prochain(membreId)).toBeNull();
      expect((await cycles.enCours(autre.membreId)).id).toBe(cycleAutre);
    });

    it('cycles l’un après l’autre : chaque fonds est pris une fois, jamais rendu ni « libéré »', async () => {
      const { membreId, jours } = await creerMembre();
      let joursCycle = jours;
      for (let i = 0; i < 3; i++) {
        await confirmer(await creerDepot(membreId, { jours: joursCycle }));
        expect(await portefeuille(membreId)).toMatchObject({
          soldeCotisation: 2 * MISE,
          fondsCaisseRetenu: MISE,
          retirable: 2 * MISE,
        });
        await retirer(
          membreId,
          await cycleDuJour(joursCycle[0]),
          2 * MISE,
          true,
        );
        expect((await portefeuille(membreId)).soldeCotisation).toBe(0);
        joursCycle = await ajouterCycle(membreId);
      }
      expect(await ecritures(membreId, TypeEcriture.LIBERATION_FONDS)).toEqual(
        [],
      );
      expect(
        (await ecritures(membreId, TypeEcriture.FONDS_CAISSE)).length,
      ).toBe(3);
    });

    it('score : régularité comptée jusqu’à la fermeture, malus du retrait anticipé, pas « bouclé »', async () => {
      const { membreId, jours } = await creerMembre();
      // Jours 2 et 3 prévus après la fermeture (fermeture = aujourd'hui).
      await ds.query(
        `UPDATE jours_cotisation SET date_prevue = '2099-01-01' WHERE id = ANY($1)`,
        [jours.slice(1)],
      );
      await confirmer(await creerDepot(membreId, { jours: [jours[0]] }));
      await confirmer(await creerDepot(membreId, { jours: [jours[1]] }));
      const cycleId = await cycleDuJour(jours[0]);
      await retirer(membreId, cycleId, MISE, true, true);

      const score = new ScoreService(
        ds.getRepository(Membre),
        ds.getRepository(ScoreFiabilite),
        {} as ParametreSystemeService,
        paysServiceFaux as PaysService,
      );
      const { donnees } = await (
        score as unknown as {
          lireDonnees: (
            id: number,
            mois: number,
          ) => Promise<{ donnees: DonneesScore }>;
        }
      ).lireDonnees(membreId, 6);
      // Seul le jour 1 était dû avant la fermeture ; le jour 2, payé en
      // avance, est prévu après : il n'est pas compté.
      expect(donnees.cyclesTermines).toEqual([
        { joursDus: 1, joursPayes: 1, boucle: false },
      ]);
      expect(donnees.retraitsPenalises).toBe(1);
    });
  });
});
