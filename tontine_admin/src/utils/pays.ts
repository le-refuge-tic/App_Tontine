import type { MoyenPaiement, Pays } from "../api/types";
import { formaterNombre } from "./format";

export type ReglageMoyen = "actif" | "collecte" | "retrait";

/** « Les 42 membres (Bénin) ne pourront plus ». */
const nePourrontPlus = (p: Pays): string => {
  const n = p.nombreMembres;
  if (n === 1) return `Le seul membre (${p.nom}) ne pourra plus`;
  return `Les ${n ? `${formaterNombre(n)} ` : ""}membres (${p.nom}) ne pourront plus`;
};

/** Ce que change l'ouverture ou la fermeture d'un pays, dit avant de confirmer. */
export function consequencesPays(p: Pays): string[] {
  if (!p.actif) {
    return [
      `Les personnes avec un numéro +${p.indicatif} pourront s'inscrire.`,
      "Vérifiez d'abord avec FedaPay que les dépôts et les retraits y fonctionnent.",
    ];
  }
  return [
    `Plus aucune inscription avec un numéro +${p.indicatif}.`,
    ...(p.nombreMembres === 0
      ? []
      : ["Ses membres actuels peuvent toujours se connecter, déposer et retirer."]),
  ];
}

/** Ce que change un réglage d'un moyen de paiement, dit avant de confirmer. */
export function consequencesMoyen(p: Pays, moyen: MoyenPaiement, reglage: ReglageMoyen): string[] {
  const actions =
    reglage === "collecte" ? "déposer" : reglage === "retrait" ? "retirer" : "déposer ou retirer";
  if (!moyen[reglage]) {
    return [
      reglage === "actif"
        ? "Ce moyen sera de nouveau proposé, selon ses réglages Dépôts et Retraits."
        : `Les membres (${p.nom}) pourront ${actions} par ce moyen${moyen.actif ? "" : ", une fois qu'il sera actif"}.`,
      `Vérifiez d'abord que FedaPay l'accepte (code « ${moyen.code} ») : sinon les opérations échoueront.`,
    ];
  }
  const lignes = [`${nePourrontPlus(p)} ${actions} par ce moyen.`];
  const dernierDepot =
    reglage !== "retrait" &&
    moyen.actif &&
    moyen.collecte &&
    !(p.moyensPaiement ?? []).some((m) => m.id !== moyen.id && m.actif && m.collecte);
  if (dernierDepot) {
    lignes.push(
      "C'est le dernier moyen de dépôt : l'application ouvrira la page de paiement de FedaPay. Les dépôts ne seront donc pas arrêtés.",
    );
  }
  lignes.push("Les opérations déjà lancées ne changent pas.");
  return lignes;
}
