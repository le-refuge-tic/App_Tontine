import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

/**
 * Retour automatique dans l'application après un paiement FedaPay.
 *
 * 1. L'app calcule son adresse de retour (`urlRetourPaiement`) et l'envoie au
 *    serveur avec la demande de dépôt.
 * 2. Le serveur la donne à FedaPay ; après le paiement, la page de retour du
 *    serveur renvoie le navigateur vers cette adresse.
 * 3. `openAuthSessionAsync` attend justement cette adresse : le navigateur se
 *    ferme tout seul et l'écran reprend (attente de la confirmation).
 */

/** Chemin de l'adresse de retour (écran de secours : `app/paiement-retour.tsx`). */
export const CHEMIN_RETOUR_PAIEMENT = "paiement-retour";

/**
 * Adresse de l'app à rouvrir après le paiement, selon la façon dont elle tourne :
 * - APK : `tontinemobile://paiement-retour` ;
 * - Expo Go : `exp://xxxx.exp.direct/--/paiement-retour`.
 */
export function urlRetourPaiement(): string {
  return Linking.createURL(CHEMIN_RETOUR_PAIEMENT);
}

/** Vrai si un lien entrant est le retour de paiement (avec ou sans paramètres). */
export function estLienRetourPaiement(lien: string): boolean {
  const sansParametres = lien.split(/[?#]/)[0].replace(/\/+$/, "");
  return sansParametres.endsWith(`/${CHEMIN_RETOUR_PAIEMENT}`) || sansParametres === CHEMIN_RETOUR_PAIEMENT;
}

/**
 * Ouvre la page de paiement FedaPay. La promesse se termine quand le
 * navigateur se ferme : tout seul au retour dans l'app, ou fermé par le membre.
 * Dans les deux cas, l'écran passe ensuite en attente de confirmation
 * (c'est le serveur qui dit si le paiement a réussi).
 */
export async function ouvrirPagePaiement(urlPaiement: string): Promise<void> {
  const urlRetour = urlRetourPaiement();
  // Trace de diagnostic (développement seulement) : adresse de retour attendue.
  if (__DEV__) console.log("[RETOUR PAIEMENT] adresse attendue :", urlRetour);
  await WebBrowser.openAuthSessionAsync(urlPaiement, urlRetour);
}
