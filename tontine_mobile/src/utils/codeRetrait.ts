/** Nombre de chiffres du code de retrait demandé par l'application. */
export const LONGUEUR_CODE_RETRAIT = 4;

/**
 * Vrai pour les codes qu'on devine en premier : un chiffre répété (1111) ou une
 * suite (1234, 4321). Même règle que le serveur, qui reste seul juge : ici elle
 * sert à prévenir le membre avant de lui faire confirmer son code.
 */
export function estCodeTropSimple(code: string): boolean {
  return /^(\d)\1+$/.test(code) || "01234567890".includes(code) || "09876543210".includes(code);
}
