/**
 * Le serveur est-il en train de se réveiller ? (Render, offre gratuite :
 * s'endort après ~15 min sans requête, met ~50 s à repartir.)
 *
 * « Oui » dès qu'une requête attend une réponse depuis trop longtemps, ou
 * qu'une lecture est relancée faute de réponse. « Non » dès que le serveur
 * répond (quelle que soit la réponse), ou quand plus aucune requête n'attend.
 * Mis à jour par `client.ts` ; lu par l'interface via `useServeurEnReveil`.
 */

let enReveil = false;
/** Requêtes en attente longue (pour revenir à « non » quand toutes ont fini). */
let attentesLongues = 0;
const ecouteurs = new Set<() => void>();

function definir(valeur: boolean): void {
  if (enReveil === valeur) return;
  enReveil = valeur;
  ecouteurs.forEach((ecouteur) => ecouteur());
}

export function serveurEnReveil(): boolean {
  return enReveil;
}

export function abonnerEtatServeur(ecouteur: () => void): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/** Une requête attend depuis trop longtemps. Renvoie la fonction à appeler quand elle se termine. */
export function debutAttenteLongue(): () => void {
  attentesLongues += 1;
  definir(true);
  let terminee = false;
  return () => {
    if (terminee) return;
    terminee = true;
    attentesLongues = Math.max(0, attentesLongues - 1);
    if (attentesLongues === 0) definir(false);
  };
}

/** Le serveur a répondu : il est réveillé. */
export function reponseRecue(): void {
  definir(false);
}
