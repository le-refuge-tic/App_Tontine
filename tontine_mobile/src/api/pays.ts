import { EST_MODE_DEMO } from "@/constants/env";
import { delaiDemo, paysDemo } from "./fixtures";
import { requete } from "./client";
import type { Pays } from "./types";

/**
 * GET /pays — pays ouverts aux inscriptions, avec indicatif, longueur du
 * numéro, fuseau, devise et moyens de paiement. Public (sans jeton).
 */
export async function listerPays(): Promise<Pays[]> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return paysDemo;
  }
  return requete<Pays[]>("/pays", { sansAuth: true });
}
