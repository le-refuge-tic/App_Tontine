import type { TourGroupe } from "../api/types";

export const nombreMains = (n: number): string => `${n} main${n > 1 ? "s" : ""}`;

export type EtatTour = "a_venir" | "prochain" | "complet" | "retards";

/**
 * État d'un tour. Avant sa clôture, un membre qui n'a pas payé n'est pas en
 * retard : il est seulement attendu.
 */
export function etatTour(tour: TourGroupe, tours: TourGroupe[]): EtatTour {
  if (tour.argent?.statut === "cloture") {
    return tour.argent.impayes.length > 0 ? "retards" : "complet";
  }
  const prochain = tours.find((t) => t.argent?.statut === "ouvert");
  return prochain?.numero === tour.numero ? "prochain" : "a_venir";
}
