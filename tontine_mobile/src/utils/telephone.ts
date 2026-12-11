import type { Pays } from "@/api/types";

/** Ce qu'il faut savoir d'un pays pour lire un numéro (vient de GET /pays). */
export type PaysTelephone = Pick<Pays, "indicatif" | "longueurNumero">;

/** Extrait uniquement les chiffres d'une saisie. */
function chiffres(s: string): string {
  return s.replace(/\D/g, "");
}

/**
 * Normalise un numéro saisi pour l'envoi à l'API : indicatif + numéro local
 * (ex. Bénin : "229" + 10 chiffres ; Togo : "228" + 8 chiffres).
 * Accepte le numéro local seul, ou précédé de l'indicatif, avec ou sans
 * espaces, « + » ou tirets. Renvoie null si le nombre de chiffres est incorrect.
 */
export function normaliserTelephonePourEnvoi(saisie: string, pays: PaysTelephone): string | null {
  const d = chiffres(saisie);
  if (d.length === pays.longueurNumero) return `${pays.indicatif}${d}`;
  if (d.length === pays.indicatif.length + pays.longueurNumero && d.startsWith(pays.indicatif)) return d;
  return null;
}

/** Vrai si la saisie contient exactement le nombre de chiffres locaux du pays. */
export function validerTelephone(saisie: string, pays: PaysTelephone): boolean {
  return chiffres(saisie).length === pays.longueurNumero;
}

/**
 * Filtre la saisie pour ne garder que les chiffres locaux (sans indicatif).
 * Utilisé dans onChangeText pour alimenter l'état du champ.
 */
export function chiffresLocauxSaisis(saisie: string, pays: PaysTelephone): string {
  const d = chiffres(saisie);
  // L'indicatif n'est retiré que si le numéro est plus long qu'un numéro local
  // (sinon un numéro local qui commence comme l'indicatif serait tronqué).
  return d.length > pays.longueurNumero && d.startsWith(pays.indicatif) ? d.slice(pays.indicatif.length) : d;
}

/**
 * Affiche un numéro stocké sous la forme "+229 01 97 00 00 00".
 * Sans pays connu, le numéro est affiché tel quel avec un « + ».
 */
export function formaterTelephoneAffichage(phone: string, pays?: PaysTelephone | null): string {
  const d = chiffres(phone);
  if (!pays || !d.startsWith(pays.indicatif)) return `+${d}`;
  const local = d.slice(pays.indicatif.length);
  const groupes = local.match(/.{1,2}/g) ?? [];
  return `+${pays.indicatif} ${groupes.join(" ")}`;
}

/** Exemple de numéro local groupé par 2, de la bonne longueur ("01 23 45 67"). */
export function exempleTelephone(pays: PaysTelephone): string {
  const chiffresExemple = "0123456789".repeat(2).slice(0, pays.longueurNumero);
  return (chiffresExemple.match(/.{1,2}/g) ?? []).join(" ");
}
