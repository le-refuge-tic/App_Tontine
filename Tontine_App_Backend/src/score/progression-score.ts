import { ajouterJours } from '../common/utils/dates.util';
import { TOTAL_JOURS_CYCLE } from '../common/utils/cycle.util';
import {
  calculerScore,
  type CritereScore,
  type DonneesScore,
  type NiveauScore,
  type ParametresScore,
  type ResultatScore,
} from './calcul-score';

/**
 * Progression affichée au membre AUTOUR de son score (24/12/2026) : prochain
 * niveau, points à gagner, série de jours payés, score possible. Le calcul du
 * score lui-même reste celui de `calculerScore`, réutilisé tel quel.
 */

/** Cycle du membre, pour savoir quelle action lui proposer. */
export type EtatCycleScore = 'aucun' | 'a_venir' | 'a_payer' | 'boucle';

/** Une date de cotisation : payée ou non. */
export interface JourSerie {
  date: string;
  paye: boolean;
}

export interface CritereProgression extends CritereScore {
  /** Points encore à gagner, ramenés sur 100 comme le score. */
  aGagner: number;
}

export interface ScoreMembre extends ResultatScore {
  criteres: CritereProgression[];
  seuils: ParametresScore['seuils'];
  /** Null au niveau le plus haut, ou sans score. */
  prochainNiveau: { niveau: NiveauScore; pointsManquants: number } | null;
  /** Jours payés d'affilée jusqu'à aujourd'hui. */
  serieJours: number;
  /** Score si le cycle (en cours ou prochain) est entièrement payé ; null si compte non actif. */
  scorePossible: number | null;
  etatCycle: EtatCycleScore;
}

/**
 * Jours payés d'affilée. Aujourd'hui pas encore payé ne casse pas la série ;
 * un jour non payé, ou une date sans cycle, l'arrête.
 */
export function calculerSerie(jours: JourSerie[], aujourdhui: string): number {
  const payes = new Set(jours.filter((j) => j.paye).map((j) => j.date));
  let date = payes.has(aujourdhui) ? aujourdhui : ajouterJours(aujourdhui, -1);
  let serie = 0;
  while (payes.has(date)) {
    serie += 1;
    date = ajouterJours(date, -1);
  }
  return serie;
}

/** Premier niveau au-dessus du score, et ce qu'il manque pour l'atteindre. */
function trouverProchainNiveau(
  score: number | null,
  seuils: ParametresScore['seuils'],
): ScoreMembre['prochainNiveau'] {
  if (score === null) return null;
  const paliers: { niveau: NiveauScore; seuil: number }[] = [
    { niveau: 'correct', seuil: seuils.correct },
    { niveau: 'fiable', seuil: seuils.fiable },
    { niveau: 'tres_fiable', seuil: seuils.tresFiable },
  ];
  const suivant = paliers.find((p) => p.seuil > score);
  return suivant
    ? { niveau: suivant.niveau, pointsManquants: suivant.seuil - score }
    : null;
}

export function calculerProgression(
  donnees: DonneesScore,
  parametres: ParametresScore,
  serieJours: number,
  etatCycle: EtatCycleScore,
): ScoreMembre {
  const resultat = calculerScore(donnees, parametres);
  const sommePoids = resultat.criteres.reduce((s, c) => s + c.maximum, 0);

  // Même calcul, avec un cycle entièrement payé en plus.
  const possible = calculerScore(
    {
      ...donnees,
      cyclesTermines: [
        ...donnees.cyclesTermines,
        {
          joursDus: TOTAL_JOURS_CYCLE,
          joursPayes: TOTAL_JOURS_CYCLE,
          boucle: true,
        },
      ],
    },
    parametres,
  );

  return {
    ...resultat,
    criteres: resultat.criteres.map((c) => ({
      ...c,
      aGagner:
        sommePoids > 0
          ? Math.round(((c.maximum - c.points) * 1000) / sommePoids) / 10
          : 0,
    })),
    seuils: parametres.seuils,
    prochainNiveau: trouverProchainNiveau(resultat.score, parametres.seuils),
    serieJours,
    scorePossible: possible.score,
    etatCycle,
  };
}
