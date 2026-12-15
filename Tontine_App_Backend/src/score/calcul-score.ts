/**
 * Score de fiabilité d'un membre (décisions de Pédro du 14/12/2026) :
 * 0 à 100, calculé à partir des données existantes, sur une période récente.
 * Tous les poids, seuils et la période sont des paramètres système : aucune
 * valeur métier n'est écrite ici. Affichage seulement pour l'instant.
 */

/** Niveau affiché au membre et à l'admin. */
export type NiveauScore =
  | 'en_construction'
  | 'indisponible'
  | 'a_construire'
  | 'correct'
  | 'fiable'
  | 'tres_fiable';

/** Critères du score, dans l'ordre d'affichage. */
export type CleCritere =
  'regularite' | 'cycles_boucles' | 'retraits' | 'anciennete' | 'projets';

/** Un cycle terminé de la période. */
export interface CycleTermineScore {
  /** Somme des coefficients des jours du cycle (31). */
  joursDus: number;
  /** Somme des coefficients des jours payés. */
  joursPayes: number;
  /** Vrai si tous les jours sont payés. */
  boucle: boolean;
}

/** Données d'un membre utiles au score (lues en base par `ScoreService`). */
export interface DonneesScore {
  /** Faux pour un membre suspendu ou clôturé : pas de score. */
  estActif: boolean;
  cyclesTermines: CycleTermineScore[];
  /** Retraits réussis avec pénalité (cotisation ou projet) dans la période. */
  retraitsPenalises: number;
  /** Mois entiers depuis l'inscription. */
  moisAnciennete: number;
  /** Au moins un projet a atteint son objectif. */
  objectifAtteint: boolean;
}

/** Paramètres du score (`ParametreSysteme`, clés `score_*`). */
export interface ParametresScore {
  poids: Record<CleCritere, number>;
  /** Points perdus par retrait pénalisé (critère « retraits »). */
  pointsParRetraitPenalise: number;
  seuils: { correct: number; fiable: number; tresFiable: number };
}

/** Détail d'un critère : points obtenus sur le maximum (= son poids). */
export interface CritereScore {
  cle: CleCritere;
  points: number;
  maximum: number;
}

export interface ResultatScore {
  /** 0 à 100, ou null (en construction, ou membre non actif). */
  score: number | null;
  niveau: NiveauScore;
  criteres: CritereScore[];
}

/** Arrondi à une décimale (affichage du détail). */
function arrondi1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Part `partie / total` du poids (0 si total nul). */
function part(poids: number, partie: number, total: number): number {
  return total > 0 ? (poids * partie) / total : 0;
}

/** Points de chaque critère, avant mise à l'échelle sur 100. */
export function calculerCriteres(
  d: DonneesScore,
  p: ParametresScore,
): CritereScore[] {
  const dus = d.cyclesTermines.reduce((s, c) => s + c.joursDus, 0);
  const payes = d.cyclesTermines.reduce((s, c) => s + c.joursPayes, 0);
  const boucles = d.cyclesTermines.filter((c) => c.boucle).length;

  const points: Record<CleCritere, number> = {
    regularite: part(p.poids.regularite, payes, dus),
    cycles_boucles: part(
      p.poids.cycles_boucles,
      boucles,
      d.cyclesTermines.length,
    ),
    retraits: Math.max(
      0,
      p.poids.retraits - d.retraitsPenalises * p.pointsParRetraitPenalise,
    ),
    // 1 point par mois d'ancienneté, plafonné au poids du critère.
    anciennete: Math.min(p.poids.anciennete, Math.max(0, d.moisAnciennete)),
    projets: d.objectifAtteint ? p.poids.projets : 0,
  };

  return (Object.keys(points) as CleCritere[]).map((cle) => ({
    cle,
    points: arrondi1(points[cle]),
    maximum: p.poids[cle],
  }));
}

/** Niveau correspondant à un score, selon les seuils. */
export function niveauDuScore(
  score: number,
  seuils: ParametresScore['seuils'],
): NiveauScore {
  if (score >= seuils.tresFiable) return 'tres_fiable';
  if (score >= seuils.fiable) return 'fiable';
  if (score >= seuils.correct) return 'correct';
  return 'a_construire';
}

/**
 * Score d'un membre. Sans cycle terminé dans la période : « en construction »
 * (pas de chiffre, pour ne pas pénaliser un nouveau membre). Membre suspendu
 * ou clôturé : « indisponible ». Si la somme des poids n'est pas 100, le
 * total est ramené sur 100.
 */
export function calculerScore(
  d: DonneesScore,
  p: ParametresScore,
): ResultatScore {
  const criteres = calculerCriteres(d, p);
  if (!d.estActif) {
    return { score: null, niveau: 'indisponible', criteres };
  }
  const sommePoids = criteres.reduce((s, c) => s + c.maximum, 0);
  if (d.cyclesTermines.length === 0 || sommePoids === 0) {
    return { score: null, niveau: 'en_construction', criteres };
  }
  const total = criteres.reduce((s, c) => s + c.points, 0);
  const score = Math.min(100, Math.round((total * 100) / sommePoids));
  return { score, niveau: niveauDuScore(score, p.seuils), criteres };
}
