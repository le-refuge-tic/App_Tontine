import type { NiveauScore } from "@/api/types";
import type { NomIcone } from "@/components/Icone";
import { theme } from "@/theme";

/** Rang et apparence d'un niveau du score (`fond` : carte de l'accueil). Rang -1 : compte sans score. */
export const NIVEAUX_SCORE: Record<NiveauScore, { rang: number; icone: NomIcone; couleur: string; fond: readonly [string, string] }> = {
  indisponible: { rang: -1, icone: "remove", couleur: theme.couleurs.niveauDepart, fond: theme.couleurs.fondDepart },
  en_construction: { rang: 0, icone: "rocket", couleur: theme.couleurs.niveauDepart, fond: theme.couleurs.fondDepart },
  a_construire: { rang: 1, icone: "leaf", couleur: theme.couleurs.niveauEnRoute, fond: theme.couleurs.fondEnRoute },
  correct: { rang: 2, icone: "flame", couleur: theme.couleurs.niveauRegulier, fond: theme.couleurs.fondRegulier },
  fiable: { rang: 3, icone: "star", couleur: theme.couleurs.niveauFiable, fond: theme.couleurs.fondFiable },
  tres_fiable: { rang: 4, icone: "trophy", couleur: theme.couleurs.niveauChampion, fond: theme.couleurs.fondChampion },
};
