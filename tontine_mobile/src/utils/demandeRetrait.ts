import type { DemandeRetraitCotisation, DemandeRetraitEpargne } from "@/api/types";

/**
 * Clé texte d'une demande de retrait : "total", "1500", ou "" si la saisie est
 * invalide. Une chaîne se temporise sans boucle de rendus (contrairement à un objet).
 */
export function cleDemandeRetrait(mode: "partiel" | "tout", montant: number, maximum: number): string {
  if (mode === "tout") return maximum > 0 ? "total" : "";
  return montant > 0 && montant <= maximum ? String(montant) : "";
}

/** Clé texte → demande envoyée au serveur (null si la clé est vide). */
export function versDemandeRetrait(cle: string): DemandeRetraitEpargne | null {
  if (cle === "") return null;
  return cle === "total" ? { total: true } : { montant: Number(cle) };
}

/** Clé texte d'une demande de cotisation : "<cycleId>|total", "<cycleId>|1500", ou "". */
export function cleDemandeRetraitCotisation(cycleId: number | null, cle: string): string {
  return cycleId !== null && cle !== "" ? `${cycleId}|${cle}` : "";
}

/** Clé texte → demande de retrait de cotisation (null si la clé est vide). */
export function versDemandeRetraitCotisation(cle: string): DemandeRetraitCotisation | null {
  const [cycle, reste = ""] = cle.split("|");
  const demande = versDemandeRetrait(reste);
  return demande ? { cycleId: Number(cycle), ...demande } : null;
}
