import type { Parametre, RegleParametre } from "../api/types";
import { GROUPES_PARAMETRES } from "../constants/libelles";
import { formaterMontant, formaterNombre } from "./format";

export interface ParametreAffiche extends Parametre {
  titre: string;
  aide: string;
  unite: string;
}

interface GroupeAffiche {
  titre: string;
  parametres: ParametreAffiche[];
}

/** Range les paramètres reçus par groupe. Les clés sans libellé vont dans « Autres ». */
export function grouperParametres(
  recus: Parametre[],
): GroupeAffiche[] {
  const restants = new Map(recus.map((p) => [p.cle, p]));
  const groupes: GroupeAffiche[] = GROUPES_PARAMETRES.map((g) => ({
    titre: g.titre,
    parametres: g.parametres.flatMap((libelle) => {
      const p = restants.get(libelle.cle);
      restants.delete(libelle.cle);
      return p ? [{ ...p, ...libelle }] : [];
    }),
  }));
  groupes.push({
    titre: "Autres",
    parametres: [...restants.values()].map((p) => ({
      ...p,
      titre: p.cle,
      aide: p.description ?? "",
      unite: p.regle?.nature === "pourcentage" ? "%" : "",
    })),
  });
  return groupes.filter((g) => g.parametres.length > 0);
}

/** « 2.75 » et « % » → « 2,75 % ». */
export function formaterValeur(valeur: string, unite: string, symbole: string): string {
  if (unite === "montant") return formaterMontant(Number(valeur), symbole);
  const texte = unite === "%" ? valeur.replace(".", ",") : valeur.replaceAll(",", ", ");
  const singulier = valeur === "1" && !["mois", "fois"].includes(unite);
  return `${texte}\u00a0${singulier ? unite.replace(/s$/, "") : unite}`.trim();
}

export function aideSaisie(regle: RegleParametre | null): string {
  if (!regle) return "Texte de 255 caractères au plus.";
  if (regle.nature === "liste_entiers") {
    return `Nombres entiers entre ${regle.min} et ${regle.max}, séparés par des virgules.`;
  }
  return regle.nature === "pourcentage"
    ? "Entre 0 et 100, avec deux décimales au plus."
    : `Nombre entier entre ${formaterNombre(regle.min)} et ${formaterNombre(regle.max)}.`;
}

/**
 * Valeur à envoyer (virgule remplacée par un point), ou null si la saisie est
 * incorrecte. Le serveur refait le contrôle.
 */
export function lireSaisie(saisie: string, regle: RegleParametre | null): string | null {
  const texte = saisie.trim();
  if (!regle) return texte.length > 0 && texte.length <= 255 ? texte : null;
  if (regle.nature === "pourcentage") {
    const nombre = texte.replace(",", ".");
    return /^\d+(\.\d{1,2})?$/.test(nombre) && Number(nombre) <= 100 ? String(Number(nombre)) : null;
  }
  if (regle.nature === "liste_entiers") {
    const nombres = texte.split(",").map((n) => (/^\s*\d+\s*$/.test(n) ? Number(n) : NaN));
    return nombres.every((n) => n >= regle.min && n <= regle.max)
      ? [...new Set(nombres)].sort((a, b) => a - b).join(",")
      : null;
  }
  const entier = texte.replace(/\s/g, "");
  return /^\d+$/.test(entier) && Number(entier) >= regle.min && Number(entier) <= regle.max
    ? String(Number(entier))
    : null;
}
