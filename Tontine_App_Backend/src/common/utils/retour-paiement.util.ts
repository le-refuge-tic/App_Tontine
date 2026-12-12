/**
 * Retour automatique dans l'application après un paiement FedaPay.
 *
 * Le mobile envoie, avec chaque dépôt, l'adresse à laquelle il veut être
 * rappelé (`urlRetour`), calculée par `Linking.createURL` :
 * - APK : `tontinemobile://paiement-retour` ;
 * - Expo Go : `exp://xxxx.exp.direct/--/paiement-retour`.
 *
 * Le serveur la glisse dans le `callback_url` donné à FedaPay
 * (`/api/v1/paiement/retour?app=...`). La page de retour renvoie alors le
 * navigateur vers l'application, qui le ferme toute seule.
 *
 * Sécurité : seules les adresses d'application sont acceptées (jamais
 * `http(s)` ni `javascript:`), pour que la page de retour ne puisse pas servir
 * à envoyer quelqu'un vers un faux site.
 */

/** Chemin de la page de retour (préfixe global `/api/v1` compris). */
export const CHEMIN_RETOUR_PAIEMENT = '/api/v1/paiement/retour';

/**
 * Schémas d'adresse acceptés : celui de l'application (`scheme` de
 * `tontine_mobile/app.json`) et ceux d'Expo Go (développement).
 */
export const SCHEMAS_RETOUR_APP: readonly string[] = [
  'tontinemobile:',
  'exp:',
  'exps:',
];

/** Longueur maximale d'une adresse de retour. */
export const LONGUEUR_MAX_URL_RETOUR = 500;

/**
 * Vrai si `url` est une adresse de retour vers l'application acceptable :
 * texte court, sans espace ni caractère de contrôle, avec un schéma autorisé.
 */
export function estUrlRetourAppValide(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  if (url.length === 0 || url.length > LONGUEUR_MAX_URL_RETOUR) return false;
  // Aucun espace ni caractère de contrôle (codes 0 à 32 et 127).
  for (const caractere of url) {
    const code = caractere.charCodeAt(0);
    if (code <= 32 || code === 127) return false;
  }
  let analysee: URL;
  try {
    analysee = new URL(url);
  } catch {
    return false;
  }
  return SCHEMAS_RETOUR_APP.includes(analysee.protocol.toLowerCase());
}

/**
 * Construit le `callback_url` donné à FedaPay. Avec une `urlRetour` valide,
 * elle est ajoutée en paramètre `app` ; sinon (absente ou refusée), la page
 * de retour simple est utilisée, comme avant.
 */
export function construireUrlCallback(
  appPublicUrl: string,
  urlRetour?: string | null,
): string {
  const base = `${appPublicUrl}${CHEMIN_RETOUR_PAIEMENT}`;
  if (!estUrlRetourAppValide(urlRetour)) return base;
  return `${base}?app=${encodeURIComponent(urlRetour)}`;
}

/** Échappe un texte pour l'insérer dans du HTML (contenu ou attribut). */
export function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
