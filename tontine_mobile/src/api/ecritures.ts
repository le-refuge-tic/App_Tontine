import { requete } from "./client";
import type { EcritureComptable } from "./types";

/** GET /ecritures-comptables — écritures du grand livre du membre. */
export async function listerEcritures(): Promise<EcritureComptable[]> {
  return requete<EcritureComptable[]>("/ecritures-comptables");
}
