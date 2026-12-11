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

/**
 * Nombre de jours couverts par un cycle, `dateFin` incluse. Les deux dates
 * appartiennent obligatoirement au même mois calendaire : le résultat est donc
 * `jour(dateFin) − jour(dateDebut) + 1`.
 */
export function nbJoursCycle(dateDebut: string, dateFin: string): number {
  const debut = decomposerISO(dateDebut);
  const fin = decomposerISO(dateFin);
  if (debut.annee !== fin.annee || debut.mois !== fin.mois) {
    throw new Error(
      `Un cycle doit tenir dans un seul mois calendaire (début ${dateDebut}, fin ${dateFin}).`,
    );
  }
  return fin.jour - debut.jour + 1;
}
