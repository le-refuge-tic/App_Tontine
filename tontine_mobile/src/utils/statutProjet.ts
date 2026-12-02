import { theme } from "@/theme";
import { LIB_STATUT_ACTIF, LIB_STATUT_CLOTURE, LIB_STATUT_RETIRE } from "@/constants/libelles";
import type { StatutEpargne } from "@/api/types";

/** Libellé affiché d'un statut de projet. */
export function libelleStatutProjet(statut: StatutEpargne): string {
  switch (statut) {
    case "active":
      return LIB_STATUT_ACTIF;
    case "retiree":
      return LIB_STATUT_RETIRE;
    case "cloturee":
      return LIB_STATUT_CLOTURE;
  }
}

/** Couleur de la pastille de statut : vert si actif, gris sinon. */
export function couleurStatutProjet(statut: StatutEpargne): string {
  return statut === "active" ? theme.couleurs.succes : theme.couleurs.texteSecondaire;
}

/** Ordre d'affichage : projets actifs d'abord. */
export function rangStatutProjet(statut: StatutEpargne): number {
  return statut === "active" ? 0 : 1;
}
