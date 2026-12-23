import { requete } from "./client";
import type { Portefeuille, PortefeuilleVue } from "./types";

/** GET /portefeuilles — portefeuille brut du membre (liste). */
export async function obtenirPortefeuille(): Promise<Portefeuille | null> {
  const liste = await requete<Portefeuille[]>("/portefeuilles");
  return liste[0] ?? null;
}

/**
 * GET /portefeuilles/moi — vue agrégée : soldeCotisation, soldeEpargne,
 * soldeBloque, fondsCaisseRetenu, retirable (calculé par le serveur).
 */
export async function obtenirPortefeuilleMoi(): Promise<PortefeuilleVue> {
  return requete<PortefeuilleVue>("/portefeuilles/moi");
}
