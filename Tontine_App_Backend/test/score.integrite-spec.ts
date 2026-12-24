/**
 * Score du membre et sa progression sur une VRAIE base PostgreSQL jetable :
 * série de jours payés, état du cycle, score possible. Même base et même
 * commande que `depots.integrite-spec.ts`.
 */
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import {
  Regularite,
  StatutCycle,
  StatutJourCotisation,
  StatutSouscription,
} from '../src/common/enums';
import { construireCycle } from '../src/common/utils/cycle.util';
import {
  ajouterJours,
  calculerDateFinCycle,
  dateLocaleISO,
} from '../src/common/utils/dates.util';
import { Cycle } from '../src/cycle/entities/cycle.entity';
import { Membre } from '../src/membre/entities/membre.entity';
import { ParametreSysteme } from '../src/parametre-systeme/entities/parametre-systeme.entity';
import { ParametreSystemeService } from '../src/parametre-systeme/parametre-systeme.service';
import type { PaysService } from '../src/pays/pays.service';
import { ScoreFiabilite } from '../src/score/entities/score-fiabilite.entity';
import { ScoreService } from '../src/score/score.service';
import { Souscription } from '../src/souscription/entities/souscription.entity';

const FUSEAU = 'Africa/Porto-Novo';

describe('Score du membre (PostgreSQL)', () => {
  let ds: DataSource;
  let score: ScoreService;
  let compteur = 0;
  const aujourdhui = dateLocaleISO(FUSEAU);

  async function creerSouscription(): Promise<{
    membreId: number;
    souscription: Souscription;
  }> {
    compteur += 1;
    const [{ id }] = await ds.query<{ id: number }[]>(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ('Score', $1, 'x', 'BJ') RETURNING id`,
      [`score${Date.now()}${compteur}`],
    );
    const repo = ds.getRepository(Souscription);
    const souscription = await repo.save(
      repo.create({
        miseBase: 500,
        regularite: Regularite.JOUR,
        dateDemarrage: aujourdhui,
        statut: StatutSouscription.ACTIVE,
        membre: { id },
      }),
    );
    return { membreId: id, souscription };
  }

  /** Cycle dont les jours choisis par `estPaye` (rang à partir de 0) sont payés. */
  async function creerCycle(
    souscription: Souscription,
    numero: number,
    dateDebut: string,
    statut: StatutCycle,
    estPaye: (rang: number) => boolean,
  ): Promise<Cycle> {
    const cycle = construireCycle({
      souscription,
      numero,
      dateDebut,
      dateFin: calculerDateFinCycle(dateDebut),
      miseBase: 500,
      regularite: Regularite.JOUR,
      statut,
    });
    cycle.jourCotisations.forEach((j, rang) => {
      if (estPaye(rang)) j.statut = StatutJourCotisation.PAYE;
    });
    return ds.getRepository(Cycle).save(cycle);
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
    score = new ScoreService(
      ds.getRepository(Membre),
      ds.getRepository(ScoreFiabilite),
      new ParametreSystemeService(ds.getRepository(ParametreSysteme)),
      {
        fuseauDuMembre: () => Promise.resolve(FUSEAU),
      } as unknown as PaysService,
    );
  });

  afterAll(() => ds.destroy());

  it('nouveau membre, sans cycle', async () => {
    const { membreId } = await creerSouscription();
    const r = await score.scoreMembre(membreId);
    expect(r).toMatchObject({
      score: null,
      niveau: 'en_construction',
      serieJours: 0,
      etatCycle: 'aucun',
    });
    expect(r.scorePossible).toBeGreaterThan(0);
  });

  it('premier cycle : la série s’arrête au jour manqué, l’avance ne compte pas', async () => {
    const { membreId, souscription } = await creerSouscription();
    // Commencé il y a 5 jours ; 2e jour manqué ; demain payé en avance.
    await creerCycle(
      souscription,
      1,
      ajouterJours(aujourdhui, -5),
      StatutCycle.EN_COURS,
      (rang) => rang !== 1 && rang <= 6,
    );
    const r = await score.scoreMembre(membreId);
    expect(r).toMatchObject({
      score: null,
      serieJours: 4,
      etatCycle: 'a_payer',
    });
  });

  it('cycle fermé puis nouveau cycle le même jour : la série continue', async () => {
    const { membreId, souscription } = await creerSouscription();
    const ancien = await creerCycle(
      souscription,
      1,
      ajouterJours(aujourdhui, -3),
      StatutCycle.TERMINE,
      (rang) => rang < 3,
    );
    await ds.query(`UPDATE cycles SET ferme_le = $1 WHERE id = $2`, [
      aujourdhui,
      ancien.id,
    ]);
    await creerCycle(
      souscription,
      2,
      aujourdhui,
      StatutCycle.EN_COURS,
      (rang) => rang === 0,
    );
    const r = await score.scoreMembre(membreId);
    expect(r.serieJours).toBe(4);
    // Même score que la vue admin.
    expect(r.score).toBe((await score.scoreActuel(membreId)).score);
    expect(r.score).not.toBeNull();
  });

  it('cycle en cours tout payé : bouclé', async () => {
    const { membreId, souscription } = await creerSouscription();
    await creerCycle(
      souscription,
      1,
      aujourdhui,
      StatutCycle.EN_COURS,
      () => true,
    );
    const r = await score.scoreMembre(membreId);
    expect(r).toMatchObject({ serieJours: 1, etatCycle: 'boucle' });
  });
});
