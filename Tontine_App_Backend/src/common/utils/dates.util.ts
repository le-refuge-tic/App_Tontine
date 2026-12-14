/**
 * Utilitaires de date. Les dates de cotisation sont manipulées en
 * `YYYY-MM-DD` (chaînes, colonnes SQL `date`), dans le **fuseau du pays du
 * membre** (ex. « Africa/Porto-Novo », « Africa/Abidjan »). Le fuseau vient de
 * la table `pays` : aucun fuseau n'est écrit en dur ici. Le résultat ne dépend
 * pas du fuseau du serveur.
 */

/** Composants date (mois 0-indexé, convention JS). */
export interface ComposantsDate {
  annee: number;
  mois: number;
  jour: number;
}

/**
 * Date d'un instant dans un fuseau donné, au format `YYYY-MM-DD`.
 *
 * @example
 * // 2026-11-30 23:30 UTC : déjà le 1er décembre à Porto-Novo (UTC+1),
 * // encore le 30 novembre à Abidjan (UTC+0).
 * dateLocaleISO('Africa/Porto-Novo', new Date('2026-11-30T23:30:00Z')) // "2026-12-01"
 * dateLocaleISO('Africa/Abidjan', new Date('2026-11-30T23:30:00Z'))    // "2026-11-30"
 */
export function dateLocaleISO(
  fuseau: string,
  instant: Date = new Date(),
): string {
  const parties = new Intl.DateTimeFormat('en-US', {
    timeZone: fuseau,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const lire = (type: Intl.DateTimeFormatPartTypes): string =>
    parties.find((p) => p.type === type)?.value ?? '';
  return `${lire('year')}-${lire('month')}-${lire('day')}`;
}

/** Composants (année, mois 0-indexé, jour) de la date du jour dans un fuseau. */
export function aujourdhuiLocal(
  fuseau: string,
  instant: Date = new Date(),
): ComposantsDate {
  return decomposerISO(dateLocaleISO(fuseau, instant));
}

/**
 * Mois calendaire d'un instant dans un fuseau, au format `AAAA-MM`.
 * Contrepartie TypeScript de `TO_CHAR(e.date AT TIME ZONE :fuseau, 'YYYY-MM')`.
 */
export function moisLocal(fuseau: string, instant: Date = new Date()): string {
  return dateLocaleISO(fuseau, instant).slice(0, 7);
}

/**
 * Décompose une chaîne `YYYY-MM-DD` en composants. Le mois est 0-indexé
 * (janvier = 0), conformément à la convention JS utilisée partout ici.
 */
export function decomposerISO(iso: string): ComposantsDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    throw new Error(`Date ISO invalide (attendu YYYY-MM-JJ) : « ${iso} ».`);
  }
  return {
    annee: Number(match[1]),
    mois: Number(match[2]) - 1,
    jour: Number(match[3]),
  };
}

/** Formate des composants (mois 0-indexé) en `YYYY-MM-DD`. */
export function formatISO(annee: number, mois: number, jour: number): string {
  const mm = String(mois + 1).padStart(2, '0');
  const jj = String(jour).padStart(2, '0');
  return `${annee}-${mm}-${jj}`;
}

/** Nombre de jours d'un mois calendaire (mois 0-indexé). Gère les bissextiles. */
export function nombreJoursMois(annee: number, mois: number): number {
  return new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
}

/** Dernier jour du mois calendaire, au format `YYYY-MM-DD`. */
export function dernierJourMoisISO(annee: number, mois: number): string {
  return formatISO(annee, mois, nombreJoursMois(annee, mois));
}

/** Premier jour du mois calendaire, au format `YYYY-MM-DD`. */
export function premierJourMoisISO(annee: number, mois: number): string {
  return formatISO(annee, mois, 1);
}

/** Mois calendaire suivant (mois 0-indexé). */
export function moisSuivant(annee: number, mois: number): ComposantsDate {
  return mois === 11
    ? { annee: annee + 1, mois: 0, jour: 1 }
    : { annee, mois: mois + 1, jour: 1 };
}

/** Nombre de millisecondes dans une journée. */
const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

/** Instant UTC (minuit) d'une date `YYYY-MM-DD`, pour les calculs d'écart. */
function versUTC(iso: string): number {
  const { annee, mois, jour } = decomposerISO(iso);
  return Date.UTC(annee, mois, jour);
}

/** Date `YYYY-MM-DD` décalée de `n` jours (n peut être négatif). */
export function ajouterJours(iso: string, n: number): string {
  const d = new Date(versUTC(iso) + n * MS_PAR_JOUR);
  return formatISO(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Nombre de jours de `debut` à `fin` (0 si même date, négatif si `fin` avant). */
export function ecartJours(debut: string, fin: string): number {
  return Math.round((versUTC(fin) - versUTC(debut)) / MS_PAR_JOUR);
}

/**
 * Dernier jour d'un cycle qui commence le `dateDebut` (décision du
 * 14/12/2026) : la veille du même jour le mois suivant (15/01 → 14/02).
 * Si ce jour n'existe pas le mois suivant (départ le 29, 30 ou 31), le cycle
 * se termine le dernier jour du mois suivant (31/01 → 28/02). Le cycle compte
 * donc 28 à 31 jours ; les coefficients ramènent toujours le total à 31.
 */
export function calculerDateFinCycle(dateDebut: string): string {
  const { annee, mois, jour } = decomposerISO(dateDebut);
  const suivant = moisSuivant(annee, mois);
  const joursMoisSuivant = nombreJoursMois(suivant.annee, suivant.mois);
  if (jour > joursMoisSuivant) {
    return formatISO(suivant.annee, suivant.mois, joursMoisSuivant);
  }
  return ajouterJours(formatISO(suivant.annee, suivant.mois, jour), -1);
}

/** Nombre de jours couverts par un cycle, `dateDebut` et `dateFin` incluses. */
export function nbJoursCycle(dateDebut: string, dateFin: string): number {
  const nb = ecartJours(dateDebut, dateFin) + 1;
  if (nb < 1) {
    throw new Error(
      `La fin d'un cycle ne peut pas précéder son début (début ${dateDebut}, fin ${dateFin}).`,
    );
  }
  return nb;
}

/**
 * Date `iso` reculée de `n` mois ; si ce jour n'existe pas dans le mois
 * obtenu, dernier jour de ce mois (31/03 − 1 mois → 28/02 ou 29/02).
 */
export function retirerMois(iso: string, n: number): string {
  const { annee, mois, jour } = decomposerISO(iso);
  const total = annee * 12 + mois - n;
  const a = Math.floor(total / 12);
  const m = total - a * 12;
  return formatISO(a, m, Math.min(jour, nombreJoursMois(a, m)));
}

/** Nombre de mois entiers de `debut` à `fin` (AAAA-MM-JJ), 0 si `fin` est avant. */
export function moisEntiersEntre(debut: string, fin: string): number {
  const d = decomposerISO(debut);
  const f = decomposerISO(fin);
  const mois =
    (f.annee - d.annee) * 12 + (f.mois - d.mois) - (f.jour < d.jour ? 1 : 0);
  return Math.max(0, mois);
}
