/**
 * Listes du site admin (recherche, totaux, dates, tri, export CSV), sur une
 * VRAIE base PostgreSQL jetable. Même base et même commande que
 * `depots.integrite-spec.ts`.
 */
import { UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AdminService } from '../src/admin/admin.service';
import { ActionAdmin } from '../src/admin/entities/action-admin.entity';
import { ExportService } from '../src/admin/export.service';
import { StatutTransaction, TypeTransaction } from '../src/common/enums';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import type { JetonRafraichissementService } from '../src/jeton-rafraichissement/jeton-rafraichissement.service';
import { lireEtatKyc } from '../src/kyc/etat-kyc.util';
import { StatutKyc } from '../src/kyc/entities/dossier-kyc.entity';
import { Membre } from '../src/membre/entities/membre.entity';
import { Transaction } from '../src/transaction/entities/transaction.entity';

const PAGE = { page: 1, limite: 100 };

describe('Listes et exports du site admin (PostgreSQL)', () => {
  let ds: DataSource;
  let admin: AdminService;
  let exports: ExportService;
  /** Marque unique : la base garde les données des autres tests. */
  const marque = `Lst${Date.now()}`;
  let compteur = 0;

  async function creerMembre(
    nom: string,
    soldes = [0, 0, 0],
    codePays = 'BJ',
  ): Promise<number> {
    compteur += 1;
    const [{ id }] = await ds.query<{ id: number }[]>(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ($1, $2, 'x', $3) RETURNING id`,
      [`${nom} ${marque}`, `9${Date.now()}${compteur}`, codePays],
    );
    await ds.query(
      `INSERT INTO portefeuilles (membre_id, solde_cotisation, solde_epargne, solde_groupe, solde_bloque)
       VALUES ($1, $2, $3, $4, 0)`,
      [id, ...soldes],
    );
    return id;
  }

  async function creerTransaction(
    membreId: number,
    type: string,
    statut: string,
    montant: number,
    date: Date = new Date(),
    idFedapay: string | null = null,
  ): Promise<string> {
    compteur += 1;
    const reference = `lst_${Date.now()}_${compteur}`;
    await ds.query(
      `INSERT INTO transactions (type, statut, montant, reference_unique, id_fedapay, membre_id, date_operation)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [type, statut, montant, reference, idFedapay, membreId, date],
    );
    return reference;
  }

  const creerDossier = (membreId: number, statut: StatutKyc, age: string) =>
    ds.query(
      `INSERT INTO dossiers_kyc (membre_id, statut, nom_complet, date_naissance, adresse, type_piece, numero_piece, soumis_le)
       VALUES ($1, $2, 'X', '1990-01-01', 'Cotonou', 'passeport', 'X1', now() - $3::interval)`,
      [membreId, statut, age],
    );

  const montants = async (
    f: Parameters<AdminService['totauxTransactions']>[0],
  ) =>
    (await admin.listerTransactions({ ...PAGE, ...f })).elements
      .map((t) => t.montant)
      .sort((a, b) => a - b);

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
    admin = new AdminService(
      ds.getRepository(Membre),
      ds.getRepository(Transaction),
      {} as JetonRafraichissementService,
      new ConfigService(),
    );
    exports = new ExportService(ds.getRepository(Membre));
  });

  afterAll(() => ds.destroy());

  it('transactions : recherche par nom, téléphone, référence, n° FedaPay', async () => {
    const id = await creerMembre('Recherche');
    const idFedapay = `7${Date.now()}`;
    const reference = await creerTransaction(id, 'depot', 'reussi', 1);
    await creerTransaction(id, 'depot', 'reussi', 2, new Date(), idFedapay);
    const { phone } = await ds.getRepository(Membre).findOneByOrFail({ id });

    expect(await montants({ recherche: `recherche ${marque}` })).toEqual([
      1, 2,
    ]);
    expect(await montants({ recherche: phone.slice(1) })).toEqual([1, 2]);
    expect(await montants({ recherche: ` ${reference} ` })).toEqual([1]);
    expect(await montants({ recherche: idFedapay })).toEqual([2]);
    // Numéro FedaPay incomplet : pas trouvé. Jokers cherchés tels quels.
    expect(await montants({ recherche: idFedapay.slice(0, -1) })).toEqual([]);
    expect(await montants({ recherche: `recherche%${marque}` })).toEqual([]);
    expect(await montants({ recherche: reference.replace(/_/g, 'x') })).toEqual(
      [],
    );
  });

  it('totaux : toute la sélection, pas seulement la page', async () => {
    const membreId = await creerMembre('Totaux');
    await creerTransaction(membreId, 'depot', 'reussi', 1000);
    await creerTransaction(membreId, 'depot', 'reussi', 500);
    await creerTransaction(membreId, 'depot', 'echoue', 9999);
    await creerTransaction(membreId, 'depot', 'en_attente', 30);
    await creerTransaction(membreId, 'retrait', 'reussi', 200);

    expect(await admin.totauxTransactions({ membreId })).toEqual([
      {
        devise: 'XOF',
        symbole: 'FCFA',
        depots: {
          reussis: { nombre: 2, montant: 1500 },
          enAttente: { nombre: 1, montant: 30 },
        },
        retraits: {
          reussis: { nombre: 1, montant: 200 },
          enAttente: { nombre: 0, montant: 0 },
        },
      },
    ]);
    const [t] = await admin.totauxTransactions({
      membreId,
      type: TypeTransaction.RETRAIT,
    });
    expect(t.depots.reussis.nombre).toBe(0);
    expect(await admin.totauxTransactions({ recherche: 'aucun-tel' })).toEqual(
      [],
    );
  });

  it('attente depuis plus d’une heure', async () => {
    const membreId = await creerMembre('Lent');
    const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    await creerTransaction(membreId, 'retrait', 'en_attente', 1, ilYA(120));
    await creerTransaction(membreId, 'retrait', 'en_attente', 2, ilYA(10));
    await creerTransaction(membreId, 'retrait', 'reussi', 3, ilYA(120));
    expect(await montants({ membreId, lent: 'oui' })).toEqual([1]);
    expect(
      await montants({ membreId, lent: 'oui', type: TypeTransaction.DEPOT }),
    ).toEqual([]);
  });

  it('période : minuit dans le pays du membre (Bénin UTC+1, Togo UTC)', async () => {
    const benin = await creerMembre('Benin');
    const togo = await creerMembre('Togo', [0, 0, 0], 'TG');
    // 23 h 30 UTC le 9 : déjà le 10 au Bénin, encore le 9 au Togo.
    const date = new Date('2026-03-09T23:30:00Z');
    await creerTransaction(benin, 'depot', 'reussi', 1, date);
    await creerTransaction(togo, 'depot', 'reussi', 2, date);

    const jour = (du: string) => montants({ recherche: marque, du, au: du });
    expect(await jour('2026-03-10')).toEqual([1]);
    expect(await jour('2026-03-09')).toEqual([2]);
    const csv = await exports.transactions(benin, { membreId: benin });
    expect(csv).toContain(';10/03/2026;00:30;Dépôt;Réussie;Cotisation;');
  });

  it('membres : solde, identité la plus récente, filtres et tris', async () => {
    const texte = `Tri ${marque}`;
    const zoe = await creerMembre('Zoé Tri', [10, 20, 30]);
    const elodie = await creerMembre('Élodie Tri', [500, 0, 0]);
    const emma = await creerMembre('emma Tri');
    await creerDossier(zoe, StatutKyc.REFUSE, '2 days');
    await creerDossier(zoe, StatutKyc.EN_ATTENTE, '1 day');
    await creerDossier(elodie, StatutKyc.VERIFIE, '1 day');
    // Portefeuille absent : solde 0.
    await ds.query('DELETE FROM portefeuilles WHERE membre_id = $1', [emma]);

    const liste = (f: Partial<Parameters<typeof admin.listerMembres>[0]>) =>
      admin.listerMembres({ ...PAGE, recherche: texte, ...f });
    const ids = async (f: Parameters<typeof liste>[0]) =>
      (await liste(f)).elements.map((m) => m.id);

    expect(await ids({})).toEqual([emma, elodie, zoe]);
    expect(await ids({ tri: 'nom' })).toEqual([elodie, emma, zoe]);
    expect(await ids({ tri: 'solde' })).toEqual([elodie, zoe, emma]);
    expect(await ids({ kyc: StatutKyc.REFUSE })).toEqual([]);
    expect(await ids({ kyc: StatutKyc.EN_ATTENTE })).toEqual([zoe]);
    expect(await ids({ kyc: 'a_faire' })).toEqual([emma]);

    const page2 = await liste({ tri: 'solde', page: 2, limite: 1 });
    expect(page2.total).toBe(3);
    expect(page2.elements).toHaveLength(1);
    expect(page2.elements[0]).toMatchObject({
      id: zoe,
      solde: 60,
      kyc: 'en_attente',
    });
    // La règle SQL et la fonction de la fiche disent la même chose.
    for (const m of (await liste({})).elements) {
      expect(m.kyc).toBe((await lireEtatKyc(ds.manager, m.id)).statut);
    }
  });

  it('exports : téléphone masqué, formule neutralisée, inscrits au journal', async () => {
    const id = await creerMembre('=HYPERLINK("x")', [100, 20, 3]);
    await creerTransaction(id, 'retrait', 'en_attente', 700);
    const { phone, nom } = await ds
      .getRepository(Membre)
      .findOneByOrFail({ id });

    const filtres = { recherche: nom, tri: 'solde' as const };
    const membres = await exports.membres(id, filtres);
    const tx = await exports.transactions(id, {
      membreId: id,
      statut: StatutTransaction.EN_ATTENTE,
    });
    expect(membres.trim().split('\r\n')).toHaveLength(2);
    expect(membres).toContain(';Pas faite;100;20;3;123;FCFA');
    for (const csv of [membres, tx]) {
      expect(csv).toContain(`"'=HYPERLINK(""x"")`);
      expect(csv).toContain(`;****${phone.slice(-4)};`);
      expect(csv).not.toContain(phone);
    }

    const journal = await ds.getRepository(ActionAdmin).find({
      where: { admin: { id } },
      order: { id: 'ASC' },
    });
    expect(journal.map((a) => [a.action, a.entite, a.details])).toEqual([
      ['exporter', 'membres', { filtres, lignes: 1 }],
      [
        'exporter',
        'transactions',
        { filtres: { membreId: id, statut: 'en_attente' }, lignes: 1 },
      ],
    ]);
  });

  it('export de plus de 10 000 lignes : refusé, rien au journal', async () => {
    const id = await creerMembre('Gros');
    await ds.query(
      `INSERT INTO transactions (type, statut, montant, reference_unique, membre_id)
       SELECT 'depot', 'echoue', 1, $2 || n, $1 FROM generate_series(1, 10001) n`,
      [id, `gros-${marque}-`],
    );
    await expect(exports.transactions(id, { membreId: id })).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(await ds.getRepository(ActionAdmin).countBy({ admin: { id } })).toBe(
      0,
    );
    await ds.query('DELETE FROM transactions WHERE membre_id = $1', [id]);
  });
});
