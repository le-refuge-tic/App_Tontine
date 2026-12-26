import { requete } from "./client";
import type { EcritureComptable } from "./types";

/** GET /ecritures-comptables — les `limite` dernières écritures du membre. */
export async function listerEcritures(limite: number): Promise<EcritureComptable[]> {
  return requete<EcritureComptable[]>(`/ecritures-comptables?limite=${limite}`);
}
