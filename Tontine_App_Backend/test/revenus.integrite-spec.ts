/**
 * Revenus de l'application (site admin), sur une VRAIE base PostgreSQL jetable.
 * Même base et même commande que `depots.integrite-spec.ts`. La caisse
 * est immuable : chaque lancement date ses gains d'une année ancienne encore libre.
 */
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import { RevenusService } from '../src/admin/revenus.service';
import { CaisseApplication } from '../src/caisse-application/entities/caisse-application.entity';
import { SensEcriture, SourceCaisse, TypeEcriture } from '../src/common/enums';
import { EcritureComptable } from '../src/ecriture-comptable/entities/ecriture-comptable.entity';
import {
  fondsCaisseVerrouilles,
  totalFondsCaisseVerrouilles,
} from '../src/ecriture-comptable/fonds-caisse.util';

describe('Revenus (PostgreSQL)', () => {
  let ds: DataSource;
  let service: RevenusService;
  let membreId: number;
  let verrouillesAvant: number;
  /** Année des gains de ce lancement, et la période qui la couvre. */
  let an: number;
  let annee: { du: string; au: string };

  async function gagner(
    type: TypeEcriture,
    source: SourceCaisse,
    montant: number,
    date: string,
  ): Promise<void> {
    const ecriture = await EcritureComptable.enregistrer(ds.manager, {
      type,
      montant,
      sens: SensEcriture.DEBIT,
      description: 'test',
      membre: { id: membreId },
    });
    await ds
      .getRepository(CaisseApplication)
      .save({ source, montant, date, ecritureComptable: ecriture });
  }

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
    service = new RevenusService(ds.getRepository(CaisseApplication));
    const [{ premiere }]: { premiere: number }[] = await ds.query(
      `SELECT LEAST(2002, MIN(EXTRACT(YEAR FROM date)))::int AS premiere FROM caisse_application`,
    );
    an = premiere - 1;
    annee = { du: `${an}-01-01`, au: `${an}-12-31` };
    verrouillesAvant = await totalFondsCaisseVerrouilles(
      ds.getRepository(EcritureComptable),
    );
    const lignes: { id: number }[] = await ds.query(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ('Revenus', $1, 'x', 'BJ') RETURNING id`,
      [`rev${Date.now()}`],
    );
    membreId = lignes[0].id;
    const { PENALITE, FONDS_CAISSE, RETENUE_EPARGNE } = SourceCaisse;
    await gagner(TypeEcriture.FONDS_CAISSE, FONDS_CAISSE, 1000, `${an}-01-31`);
    await gagner(
      TypeEcriture.PENALITE_COTISATION,
      PENALITE,
      450,
      `${an}-03-01`,
    );
    await gagner(TypeEcriture.PENALITE, PENALITE, 50, `${an}-03-15`);
    await gagner(
      TypeEcriture.RETENUE_EPARGNE,
      RETENUE_EPARGNE,
      275,
      `${an}-12-31`,
    );
  });

  afterAll(() => ds.destroy());

  it('total, pénalités de cotisation et de projet séparées', async () => {
    const r = await service.resume(annee);
    expect(r.total).toBe(1775);
    expect(r.parType).toEqual({
      fonds_caisse: 1000,
      penalite_cotisation: 450,
      penalite: 50,
      retenue_epargne: 275,
    });
    expect(r.parMois).toHaveLength(12);
    expect(r.parMois.slice(0, 3)).toEqual([
      { mois: `${an}-01`, total: 1000 },
      { mois: `${an}-02`, total: 0 },
      { mois: `${an}-03`, total: 500 },
    ]);
  });

  it('bornes de la période incluses, période vide à zéro', async () => {
    const r = await service.resume({ du: `${an}-01-31`, au: `${an}-03-01` });
    expect(r.total).toBe(1450);
    expect(
      await service.resume({
        du: `${an - 1}-01-01`,
        au: `${an - 1}-12-31`,
      }),
    ).toEqual({ total: 0, parType: {}, parMois: [] });
  });

  it('détail : plus récent d’abord, filtre de type, pages', async () => {
    const page = await service.detail({ ...annee, page: 1, limite: 3 });
    expect(page.total).toBe(4);
    expect(page.elements.map((l) => l.montant)).toEqual([275, 50, 450]);
    expect(page.elements[0]).toMatchObject({
      type: 'retenue_epargne',
      date: `${an}-12-31`,
      membre: { id: membreId, nom: 'Revenus', codePays: 'BJ' },
    });
    const suite = await service.detail({ ...annee, page: 2, limite: 3 });
    expect(suite.elements.map((l) => l.montant)).toEqual([1000]);
    const filtre = await service.detail({
      ...annee,
      type: TypeEcriture.PENALITE,
      page: 1,
      limite: 20,
    });
    expect(filtre.elements.map((l) => l.montant)).toEqual([50]);
  });

  it('fonds verrouillés : total général, et par membre', async () => {
    const repo = ds.getRepository(EcritureComptable);
    expect(await totalFondsCaisseVerrouilles(repo)).toBe(
      verrouillesAvant + 1000,
    );
    expect(await fondsCaisseVerrouilles(repo, membreId)).toBe(1000);
  });
});
