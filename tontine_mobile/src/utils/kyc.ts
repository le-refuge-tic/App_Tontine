import { ErreurApi } from "@/api/client";
import type { ErreurKycRequis, StatutKyc } from "@/api/types";

/** Code d'erreur du serveur : retrait au-delà du plafond sans KYC vérifié. */
export const CODE_KYC_REQUIS = "KYC_REQUIS";

/**
 * Met en forme la saisie d'une date de naissance au fil de la frappe :
 * « 14051990 » → « 14/05/1990 » (chiffres seulement, 8 au plus).
 */
export function formaterSaisieDate(texte: string): string {
  const chiffres = texte.replace(/\D/g, "").slice(0, 8);
  if (chiffres.length <= 2) return chiffres;
  if (chiffres.length <= 4) return `${chiffres.slice(0, 2)}/${chiffres.slice(2)}`;
  return `${chiffres.slice(0, 2)}/${chiffres.slice(2, 4)}/${chiffres.slice(4)}`;
}

/**
 * « JJ/MM/AAAA » → « AAAA-MM-JJ », ou null si la date n'existe pas
 * (ex. 31/02) ou est avant 1900.
 */
export function dateSaisieVersISO(saisie: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(saisie);
  if (!m) return null;
  const [, jj, mm, aaaa] = m;
  const jour = Number(jj);
  const mois = Number(mm);
  const annee = Number(aaaa);
  if (annee < 1900 || mois < 1 || mois > 12 || jour < 1) return null;
  // Jour 0 du mois suivant = dernier jour du mois (29 février compris).
  const joursDuMois = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  if (jour > joursDuMois) return null;
  return `${aaaa}-${mm}-${jj}`;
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
