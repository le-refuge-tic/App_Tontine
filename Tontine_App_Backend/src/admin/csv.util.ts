export type ValeurCsv = string | number | null | undefined;

/** Excel exécute une cellule qui commence ainsi (injection de formule). */
const DEBUT_FORMULE = /^\s*[=+\-@\t\r]/;

function cellule(valeur: ValeurCsv): string {
  if (valeur === null || valeur === undefined) return '';
  if (typeof valeur === 'number') return String(valeur);
  // L'apostrophe force Excel à lire du texte.
  const texte = DEBUT_FORMULE.test(valeur) ? `'${valeur}` : valeur;
  return /[";\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

/**
 * CSV pour Excel en français : point-virgule entre les colonnes, et marque
 * UTF-8 au début, sans laquelle les accents sont illisibles.
 */
export const enCsv = (titres: string[], lignes: ValeurCsv[][]): string =>
  '\uFEFF' +
  [titres, ...lignes].map((l) => l.map(cellule).join(';') + '\r\n').join('');

/** « 2290197001234 » → « ****1234 » (décision du 30/12/2026). */
export const masquerTelephone = (phone: string): string =>
  `****${phone.slice(-4)}`;
