import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Membre } from '../membre/entities/membre.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { PaysService } from '../pays/pays.service';
import { Role, StatutCycle, StatutMembre } from '../common/enums';
import {
  dateLocaleISO,
  moisEntiersEntre,
  retirerMois,
} from '../common/utils/dates.util';
import {
  calculerScore,
  type CycleTermineScore,
  type DonneesScore,
  type ParametresScore,
  type ResultatScore,
} from './calcul-score';
import {
  calculerProgression,
  calculerSerie,
  type EtatCycleScore,
  type JourSerie,
  type ScoreMembre,
} from './progression-score';
import { ScoreFiabilite } from './entities/score-fiabilite.entity';

/** Nombre maximum de jours d'historique renvoyés à l'admin. */
const JOURS_HISTORIQUE_MAX = 180;

/** Nombre maximum de dates lues pour la série de jours payés d'affilée. */
const JOURS_SERIE_MAX = 400;

/** Score actuel et historique d'un membre (vue admin). */
export interface ScoreAdmin {
  actuel: ResultatScore;
  historique: { date: string; score: number | null; niveau: string }[];
}

@Injectable()
export class ScoreService {
  private readonly logger = new Logger(ScoreService.name);

  constructor(
    @InjectRepository(Membre) private readonly membreRepo: Repository<Membre>,
    @InjectRepository(ScoreFiabilite)
    private readonly scoreRepo: Repository<ScoreFiabilite>,
    private readonly parametres: ParametreSystemeService,
    private readonly paysService: PaysService,
  ) {}

  /** Paramètres du score, lus dans `ParametreSysteme` (aucune valeur en dur). */
  async lireParametres(): Promise<ParametresScore> {
    const lire = (cle: string) => this.parametres.getNumber(cle);
    return {
      poids: {
        regularite: await lire('score_poids_regularite'),
        cycles_boucles: await lire('score_poids_cycles_boucles'),
        retraits: await lire('score_poids_retraits'),
        anciennete: await lire('score_poids_anciennete'),
        projets: await lire('score_poids_projets'),
      },
      pointsParRetraitPenalise: await lire('score_points_par_retrait_penalise'),
      seuils: {
        correct: await lire('score_seuil_correct'),
        fiable: await lire('score_seuil_fiable'),
        tresFiable: await lire('score_seuil_tres_fiable'),
      },
    };
  }

  /** Score actuel d'un membre (404 s'il n'existe pas). */
  async scoreActuel(membreId: number): Promise<ResultatScore> {
    const parametres = await this.lireParametres();
    const periodeMois = await this.parametres.getNumber('score_periode_mois');
    const { donnees } = await this.lireDonnees(membreId, periodeMois);
    return calculerScore(donnees, parametres);
  }

  /** Score du membre connecté, avec sa progression (prochain niveau, série…). */
  async scoreMembre(membreId: number): Promise<ScoreMembre> {
    const parametres = await this.lireParametres();
    const periodeMois = await this.parametres.getNumber('score_periode_mois');
    const [{ donnees, aujourdhui }, jours, etatCycle] = await Promise.all([
      this.lireDonnees(membreId, periodeMois),
      this.lireJoursSerie(membreId),
      this.lireEtatCycle(membreId),
    ]);
    return calculerProgression(
      donnees,
      parametres,
      calculerSerie(jours, aujourdhui),
      etatCycle,
    );
  }

  /** Vue admin : score actuel et historique quotidien (le plus ancien d'abord). */
  async scoreAdmin(membreId: number): Promise<ScoreAdmin> {
    const actuel = await this.scoreActuel(membreId);
    const lignes = await this.scoreRepo.find({
      where: { membre: { id: membreId } },
      order: { date: 'DESC' },
      take: JOURS_HISTORIQUE_MAX,
    });
    const historique = lignes
      .reverse()
      .map((l) => ({ date: l.date, score: l.score, niveau: l.niveau }));
    return { actuel, historique };
  }

  /**
   * Chaque nuit (01:30 UTC) : score du jour de chaque membre, gardé dans
   * l'historique. Recalculer le même jour remplace la ligne (idempotent).
   */
  @Cron('30 1 * * *', { name: 'historique-scores', waitForCompletion: true })
  async tacheHistorique(): Promise<void> {
    try {
      const n = await this.enregistrerHistorique();
      this.logger.log(`Score de fiabilité : ${n} membre(s) historisé(s).`);
    } catch (erreur: unknown) {
      this.logger.error(
        `Échec de l'historique des scores : ${(erreur as Error).message}`,
      );
    }
  }

  /** Calcule et enregistre le score du jour de tous les membres. */
  async enregistrerHistorique(): Promise<number> {
    const parametres = await this.lireParametres();
    const periodeMois = await this.parametres.getNumber('score_periode_mois');
    const membres = await this.membreRepo.find({
      where: { role: Role.MEMBRE },
      select: { id: true },
    });
    for (const { id } of membres) {
      const { donnees, aujourdhui } = await this.lireDonnees(id, periodeMois);
      const r = calculerScore(donnees, parametres);
      await this.scoreRepo.query(
        `INSERT INTO scores_fiabilite (membre_id, date, score, niveau, criteres)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (membre_id, date) DO UPDATE
           SET score = EXCLUDED.score, niveau = EXCLUDED.niveau,
               criteres = EXCLUDED.criteres, calcule_le = now()`,
        [id, aujourdhui, r.score, r.niveau, JSON.stringify(r.criteres)],
      );
    }
    return membres.length;
  }

  /** Dernières dates de cotisation, tous cycles confondus, payées ou non. */
  private lireJoursSerie(membreId: number): Promise<JourSerie[]> {
    // Deux cycles peuvent avoir la même date (cycle fermé par un retrait, puis
    // nouveau cycle le même jour) : la date est payée si l'un des deux l'est.
    // Demain est inclus (fuseaux en avance sur le serveur) ; la date locale du
    // membre est appliquée ensuite par `calculerSerie`.
    return this.membreRepo.query<JourSerie[]>(
      `SELECT to_char(j.date_prevue, 'YYYY-MM-DD') AS date,
              bool_or(j.statut IN ('paye', 'rattrape')) AS paye
         FROM jours_cotisation j
         JOIN cycles c ON c.id = j.cycle_id
         JOIN souscriptions s ON s.id = c.souscription_id
        WHERE s.membre_id = $1 AND j.date_prevue <= CURRENT_DATE + 1
        GROUP BY j.date_prevue
        ORDER BY j.date_prevue DESC
        LIMIT $2`,
      [membreId, JOURS_SERIE_MAX],
    );
  }

  /** Cycle en cours (à payer ou bouclé), sinon cycle à venir, sinon aucun. */
  private async lireEtatCycle(membreId: number): Promise<EtatCycleScore> {
    const cycles = await this.membreRepo.query<
      { statut: string; boucle: boolean }[]
    >(
      `SELECT c.statut,
              NOT EXISTS (
                SELECT 1 FROM jours_cotisation j
                 WHERE j.cycle_id = c.id AND j.statut NOT IN ('paye', 'rattrape')
              ) AS boucle
         FROM cycles c
         JOIN souscriptions s ON s.id = c.souscription_id
        WHERE s.membre_id = $1 AND c.statut IN ('en_cours', 'a_venir')`,
      [membreId],
    );
    const enCours = cycles.find(
      (c) => (c.statut as StatutCycle) === StatutCycle.EN_COURS,
    );
    if (enCours && !enCours.boucle) return 'a_payer';
    if (cycles.length > (enCours ? 1 : 0)) return 'a_venir';
    return enCours ? 'boucle' : 'aucun';
  }

  /** Lit en base les données du score d'un membre, sur la période donnée. */
  private async lireDonnees(
    membreId: number,
    periodeMois: number,
  ): Promise<{ donnees: DonneesScore; aujourdhui: string }> {
    const [membre, fuseau] = await Promise.all([
      this.membreRepo.findOne({ where: { id: membreId } }),
      this.paysService.fuseauDuMembre(membreId),
    ]);
    if (!membre) {
      throw new NotFoundException(`Membre introuvable : ${membreId}.`);
    }
    const aujourdhui = dateLocaleISO(fuseau);
    const debut = retirerMois(aujourdhui, periodeMois);

    const lireCycles = this.membreRepo.query<
      { dus: string; payes: string; boucle: boolean }[]
    >(
      `SELECT SUM(j.coefficient) AS dus,
              SUM(CASE WHEN j.statut IN ('paye', 'rattrape') THEN j.coefficient ELSE 0 END) AS payes,
              -- Bouclé = ses 31 jours payés, pas seulement ceux comptés ci-dessus.
              NOT EXISTS (
                SELECT 1 FROM jours_cotisation j2
                 WHERE j2.cycle_id = c.id AND j2.statut NOT IN ('paye', 'rattrape')
              ) AS boucle
         FROM cycles c
         JOIN souscriptions s ON s.id = c.souscription_id
         JOIN jours_cotisation j ON j.cycle_id = c.id
        WHERE s.membre_id = $1 AND c.statut = 'termine' AND c.date_fin >= $2
          -- Cycle fermé par un retrait : régularité comptée jusqu'à ce jour
          -- seulement (décision du 18/12/2026) ; le retrait anticipé a son malus.
          AND (c.ferme_le IS NULL OR j.date_prevue <= c.ferme_le)
        GROUP BY c.id`,
      [membreId, debut],
    );

    // Retraits anticipés réussis (malus, même si la pénalité vaut 0) :
    // cotisation (cycle en cours vidé avant d'être bouclé) ou projet
    // (objectif non atteint).
    const lireRetraits = this.membreRepo.query<{ total: string }[]>(
      `SELECT COUNT(*) AS total
         FROM transactions t
         LEFT JOIN retraits_epargne r ON r.transaction_id = t.id
        WHERE t.membre_id = $1 AND t.type = 'retrait' AND t.statut = 'reussi'
          AND (t.date_operation AT TIME ZONE $3)::date >= $2
          AND ((t.epargne_id IS NULL AND t.est_anticipe = true) OR r.est_anticipe = true)`,
      [membreId, debut, fuseau],
    );

    const lireProjets = this.membreRepo.query<{ atteint: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM epargnes WHERE membre_id = $1 AND objectif_atteint_le IS NOT NULL
       ) AS atteint`,
      [membreId],
    );

    // Les trois lectures partent en même temps.
    const [cycles, [retraits], [projets]] = await Promise.all([
      lireCycles,
      lireRetraits,
      lireProjets,
    ]);

    const cyclesTermines: CycleTermineScore[] = cycles.map((c) => ({
      joursDus: Number(c.dus),
      joursPayes: Number(c.payes),
      boucle: c.boucle,
    }));
    return {
      aujourdhui,
      donnees: {
        estActif: membre.statut === StatutMembre.ACTIF,
        cyclesTermines,
        retraitsPenalises: Number(retraits?.total ?? 0),
        moisAnciennete: moisEntiersEntre(
          dateLocaleISO(fuseau, membre.dateInscription),
          aujourdhui,
        ),
        objectifAtteint: projets?.atteint === true,
      },
    };
  }
}
