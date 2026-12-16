import type { Pays } from "../api/types";

const nombre = new Intl.NumberFormat("fr-FR");

/** Espace normale entre les milliers : l'espace fine d'`Intl` se voit à peine avec notre police. */
export const formaterNombre = (valeur: number): string =>
  nombre.format(valeur).replace(/\u202f/g, "\u00a0");

/** « 12 500 FCFA ». Le symbole vient du pays (jamais écrit en dur). */
export const formaterMontant = (montant: number, symbole: string): string =>
  `${formaterNombre(montant)}\u00a0${symbole}`.trim();

export const trouverPays = (pays: Pays[] | undefined, code: string | undefined): Pays | undefined =>
  pays?.find((p) => p.code === code);

/** Symbole commun à tous les pays actifs, pour les totaux. Vide si les devises diffèrent. */
export function symboleCommun(pays: Pays[] | undefined): string {
  const symboles = new Set((pays ?? []).filter((p) => p.actif).map((p) => p.symboleDevise));
  return symboles.size === 1 ? [...symboles][0]! : "";
}

/** « 2290197000000 » → « +229 01 97 00 00 00 ». */
export function formaterTelephone(phone: string, pays?: Pays): string {
  if (!pays || !phone.startsWith(pays.indicatif)) return phone;
  const local = phone.slice(pays.indicatif.length);
  return `+${pays.indicatif} ${local.replace(/(\d{2})(?=\d)/g, "$1 ")}`;
}

/** Date et heure, au fuseau du pays du membre s'il est connu. */
export function formaterDateHeure(iso: string, fuseau?: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuseau,
  }).format(new Date(iso));
}

/** Date seule. Un jour « AAAA-MM-JJ » est lu tel quel, sans décalage de fuseau. */
export function formaterDate(iso: string, fuseau?: string): string {
  const jourSeul = iso.length === 10;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: jourSeul ? "UTC" : fuseau,
  }).format(new Date(iso));
}

/** « 2026-12 » → « décembre 2026 ». */
export const formaterMois = (mois: string): string =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${mois}-01`),
  );

export const formaterHeure = (iso: string, fuseau?: string): string =>
  new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuseau,
  }).format(new Date(iso));

export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/);
  return ((mots[0]?.[0] ?? "") + (mots.length > 1 ? (mots.at(-1)?.[0] ?? "") : "")).toUpperCase();
}
