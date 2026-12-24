import type { NiveauScore } from "@/api/types";
import type { NomIcone } from "@/components/Icone";
import { theme } from "@/theme";

/** Rang et apparence d'un niveau du score. Rang -1 : compte sans score. */
export const NIVEAUX_SCORE: Record<NiveauScore, { rang: number; icone: NomIcone; couleur: string }> = {
  indisponible: { rang: -1, icone: "remove", couleur: theme.couleurs.niveauDepart },
  en_construction: { rang: 0, icone: "rocket", couleur: theme.couleurs.niveauDepart },
  a_construire: { rang: 1, icone: "leaf", couleur: theme.couleurs.niveauEnRoute },
  correct: { rang: 2, icone: "flame", couleur: theme.couleurs.niveauRegulier },
  fiable: { rang: 3, icone: "star", couleur: theme.couleurs.niveauFiable },
  tres_fiable: { rang: 4, icone: "trophy", couleur: theme.couleurs.niveauChampion },
};
