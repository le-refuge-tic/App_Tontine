import type { CookieOptions } from 'express';

/** Cookie qui porte le jeton de rafraîchissement du site administrateur. */
export const COOKIE_SESSION_ADMIN = 'session_admin';

/** Fermeture automatique après 8 h sans activité (renouvelé à chaque usage). */
export const DUREE_SESSION_ADMIN_MS = 8 * 60 * 60 * 1000;

/**
 * - `httpOnly` : illisible par le JavaScript de la page.
 * - `sameSite: strict` : jamais envoyé depuis un autre site (anti-CSRF).
 * - `secure` : HTTPS seulement (Chrome et Firefox l'acceptent sur localhost).
 * - `path` : envoyé aux seules routes `/admin/auth`.
 */
export const OPTIONS_COOKIE_ADMIN: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  path: '/api/v1/admin/auth',
};

/** Lit un cookie dans l'en-tête `Cookie` (null s'il est absent). */
export function lireCookie(
  entete: string | undefined,
  nom: string,
): string | null {
  for (const morceau of (entete ?? '').split(';')) {
    const [cle, ...valeur] = morceau.trim().split('=');
    if (cle === nom) return valeur.join('=') || null;
  }
  return null;
}
