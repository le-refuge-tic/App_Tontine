import { symboleDeviseCourant } from "./paysCourant";

const SEP_MILLIERS = " "; // espace insécable fine entre les milliers
const ESPACE_DEVISE = " "; // espace insécable avant le symbole

/**
 * Groupe les milliers d'un montant entier, sans devise : "6 000".
 * La valeur absolue est utilisée (le signe est géré par l'appelant si besoin).
 */
export function formaterNombre(montant: number): string {
  const n = Number.isFinite(montant) ? Math.trunc(Math.abs(montant)) : 0;
  const s = n.toString();
  const groupes: string[] = [];
  for (let i = s.length; i > 0; i -= 3) {
    groupes.unshift(s.slice(Math.max(0, i - 3), i));
  }
  return groupes.join(SEP_MILLIERS);
}

/**
 * Formate un montant entier dans la devise du pays du membre : "6 000 FCFA".
 * La valeur absolue est utilisée (le signe est géré par l'appelant si besoin).
 */
export function formaterMontant(montant: number): string {
  return `${formaterNombre(montant)}${ESPACE_DEVISE}${symboleDeviseCourant()}`;
}

/** Symbole de la devise précédé d'une espace insécable (ex : soldes masqués). */
export function suffixeDevise(): string {
  return `${ESPACE_DEVISE}${symboleDeviseCourant()}`;
}
