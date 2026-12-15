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
      expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
        expect((await soldes(membreId)).soldeCotisation).toBe(3 * MISE);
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
      expect((await soldes(membreId)).soldeCotisation).toBe(0);

      await confirmer(await creerDepot(membreId, { jours: [jours[0]] }));
      expect(await notifications(membreId)).toHaveLength(0);

      // Deux fois : un paiement tardif rejoué ne crédite pas deux fois.
      await Promise.all([confirmer(ancien), confirmer(ancien)]);
      expect(await statutDe(ancien)).toBe(StatutTransaction.REUSSI);
      expect((await soldes(membreId)).soldeCotisation).toBe(2 * MISE);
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
      expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
      expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
        expect((await soldes(membreId)).soldeCotisation).toBe(2 * MISE);
      }
    });
  });

  it('annulation et confirmation en même temps : l’argent est toujours crédité', async () => {
    for (let essai = 0; essai < 10; essai++) {
      const { membreId, jours } = await creerMembre();
      const id = await creerDepot(membreId, { jours: [jours[0]] });
      await Promise.all([service.annuler(id, membreId), confirmer(id)]);
      expect(await statutDe(id)).toBe(StatutTransaction.REUSSI);
      expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
    expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
    expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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
        expect((await soldes(membreId)).soldeCotisation).toBe(MISE);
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

  describe('fonds de caisse : la mise du cycle, une seule fois', () => {
    const portefeuille = (membreId: number) =>
      new PortefeuilleService(
        ds.getRepository(Portefeuille),
        ds.getRepository(EcritureComptable),
        ds.getRepository(Transaction),
      ).trouverMoi(membreId);

    async function retirer(membreId: number, montant: number, total = false) {
      const id = await creerDepot(
        membreId,
        { jours: [] },
        StatutTransaction.EN_ATTENTE,
        montant,
      );
      await ds
        .getRepository(Transaction)
        .update(id, { type: TypeTransaction.RETRAIT, estRetraitTotal: total });
      await confirmer(id);
    }

    it('retrait partiel : le fonds du cycle reste verrouillé, le reste est retirable', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours }));
      await retirer(membreId, 300);
      expect(await portefeuille(membreId)).toMatchObject({
        soldeCotisation: 1200,
        fondsCaisseRetenu: MISE,
        retirable: 700,
      });
    });

    /** Cycles du membre (souscription comprise), du plus ancien au plus récent. */
    const cyclesDe = (membreId: number) =>
      ds.query<
        { id: number; numero: number; statut: string; souscription: string }[]
      >(
        `SELECT c.id, c.numero, c.statut, s.statut AS souscription
           FROM cycles c JOIN souscriptions s ON s.id = c.souscription_id
          WHERE s.membre_id = $1 ORDER BY c.id`,
        [membreId],
      );

    /** Cycle 2 de la même souscription. */
    const ajouterCycle2 = (membreId: number, debut: string, statut: string) =>
      inserer(
        `INSERT INTO cycles (numero, mise_base, regularite, date_debut, date_fin, fonds_caisse_retenu, souscription_id, statut)
         SELECT 2, $1, c.regularite, $2, '2099-12-31', $1, c.souscription_id, $3
           FROM cycles c JOIN souscriptions s ON s.id = c.souscription_id
          WHERE s.membre_id = $4`,
        [MISE, debut, statut, membreId],
      );

    it('retrait total avec un cycle réservé : seul le cycle en cours s’arrête, le suivant démarre', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours: [jours[0]] }));
      await confirmer(await creerDepot(membreId, { jours: [jours[1]] }));
      const cycle2 = await ajouterCycle2(membreId, '2026-12-02', 'a_venir');

      await retirer(membreId, MISE, true);
      expect(await cyclesDe(membreId)).toMatchObject([
        { numero: 1, statut: 'termine', souscription: 'active' },
        { numero: 2, statut: 'a_venir', souscription: 'active' },
      ]);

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
      await cycles.cloturerEchus();
      // Le membre le voit comme son cycle en cours.
      expect((await cycles.enCours(membreId)).id).toBe(cycle2);
    });

    it('retrait total demandé avant le cycle 2, confirmé après son départ : le cycle 2 continue', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours: [jours[0]] }));
      await confirmer(await creerDepot(membreId, { jours: [jours[1]] }));
      // Démarré après la demande (faite aujourd'hui, en temps réel).
      await ajouterCycle2(membreId, '2099-12-01', 'en_cours');
      await retirer(membreId, MISE, true);
      expect(await cyclesDe(membreId)).toMatchObject([
        { numero: 1, statut: 'termine' },
        { numero: 2, statut: 'en_cours' },
      ]);
    });

    it('retrait partiel, puis total, puis nouvelle cotisation : seul le nouveau fonds est déduit', async () => {
      const { membreId, jours } = await creerMembre();
      await confirmer(await creerDepot(membreId, { jours }));
      await retirer(membreId, 300);
      await retirer(membreId, 700, true);
      expect(await portefeuille(membreId)).toMatchObject({
        soldeCotisation: 0,
        fondsCaisseRetenu: 0,
        retirable: 0,
      });

      // Trois départs de suite : le compte reste juste à chaque fois.
      for (let i = 0; i < 3; i++) {
        const nouveaux = await ajouterCycle(membreId);
        await confirmer(await creerDepot(membreId, { jours: nouveaux }));
        expect(await portefeuille(membreId)).toMatchObject({
          soldeCotisation: 3 * MISE,
          fondsCaisseRetenu: MISE,
          retirable: 2 * MISE,
        });
        await retirer(membreId, 2 * MISE, true);
      }
      const liberations = await ecritures(
        membreId,
        TypeEcriture.LIBERATION_FONDS,
      );
      expect(liberations.map((e) => e.montant)).toEqual([500, 500, 500, 500]);
    });
  });
});
