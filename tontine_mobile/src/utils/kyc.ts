import { ErreurApi } from "@/api/client";
import type { ErreurKycRequis, StatutKyc } from "@/api/types";
import { MOIS_LONGS } from "./dates";

/** Code d'erreur du serveur : retrait au-delà du plafond sans KYC vérifié. */
export const CODE_KYC_REQUIS = "KYC_REQUIS";

/** Date choisie sur le calendrier (mois de 1 à 12) ; null = pas encore choisi. */
export interface DateEnParties {
  jour: number | null;
  mois: number | null;
  annee: number | null;
}

export const DATE_VIDE: DateEnParties = { jour: null, mois: null, annee: null };

/** Vrai si le jour, le mois et l'année sont tous choisis. */
export function dateComplete(d: DateEnParties): boolean {
  return d.jour !== null && d.mois !== null && d.annee !== null;
}

/**
 * Jour, mois, année → « AAAA-MM-JJ », ou null si incomplète, si la date
 * n'existe pas (ex. 31 février) ou si elle est avant 1900.
 */
export function datePartiesVersISO({ jour, mois, annee }: DateEnParties): string | null {
  if (jour === null || mois === null || annee === null) return null;
  if (annee < 1900 || mois < 1 || mois > 12 || jour < 1) return null;
  // Jour 0 du mois suivant = dernier jour du mois (29 février compris).
  const joursDuMois = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  if (jour > joursDuMois) return null;
  const deux = (n: number) => String(n).padStart(2, "0");
  return `${String(annee).padStart(4, "0")}-${deux(mois)}-${deux(jour)}`;
}

/** Jour, mois, année → « 15 mars 1995 », ou null si la date est incomplète ou n'existe pas. */
export function formaterDateEnParties(d: DateEnParties): string | null {
  if (!datePartiesVersISO(d)) return null;
  return `${d.jour} ${MOIS_LONGS[d.mois! - 1]!.toLowerCase()} ${d.annee}`;
}

/** « AAAA-MM-JJ » → « JJ/MM/AAAA » (récapitulatif). */
export function dateISOVersSaisie(iso: string): string {
  const [aaaa, mm, jj] = iso.split("-");
  return `${jj}/${mm}/${aaaa}`;
}

/**
 * Vrai si une personne née le `naissance` (AAAA-MM-JJ) a au moins
 * `ageMinimum` ans le jour `aujourdhui` (AAAA-MM-JJ). Même règle que le
 * serveur, qui reste seul juge : ce contrôle évite seulement un envoi inutile.
 */
export function aAgeMinimum(naissance: string, ageMinimum: number, aujourdhui: string): boolean {
  const annee = Number(aujourdhui.slice(0, 4)) - ageMinimum;
  const limite = `${String(annee).padStart(4, "0")}${aujourdhui.slice(4)}`;
  return naissance <= limite;
}

/** Détail d'une erreur 403 `KYC_REQUIS`, ou null pour toute autre erreur. */
export function lireErreurKycRequis(erreur: unknown): ErreurKycRequis | null {
  if (!(erreur instanceof ErreurApi) || erreur.code !== CODE_KYC_REQUIS || !erreur.corps) return null;
  const c = erreur.corps;
  const nombre = (v: unknown) => (typeof v === "number" ? v : 0);
  return {
    code: CODE_KYC_REQUIS,
    statutKyc: (typeof c.statutKyc === "string" ? c.statutKyc : "a_faire") as StatutKyc,
    plafond: nombre(c.plafond),
    dureeJours: nombre(c.dureeJours),
    dejaRetire: nombre(c.dejaRetire),
    resteSansKyc: nombre(c.resteSansKyc),
  };
}

/** Le membre peut-il envoyer un dossier (aucun, ou le dernier refusé) ? */
export function peutEnvoyerDossier(statut: StatutKyc | undefined): boolean {
  return statut === "a_faire" || statut === "refuse";
}
