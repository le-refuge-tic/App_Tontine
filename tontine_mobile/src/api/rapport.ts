import { requete } from "./client";
import type { RapportMensuel } from "./types";

type FiltreRapport = "tout" | "cotisations" | "retraits";

/**
 * GET /rapport?mois=AAAA-MM&type=tout|cotisations|retraits
 *
 * Renvoie { mois, ecritures[], totaux: { cotise, retire, fondsRetenu } }.
 * Les totaux sont calculés côté serveur ; le mobile les affiche tels quels.
 */
export async function obtenirRapport(
  mois: string,
  type: FiltreRapport = "tout",
): Promise<RapportMensuel> {
  const params = new URLSearchParams({ mois, type });
  return requete<RapportMensuel>(`/rapport?${params.toString()}`);
}
