import { obtenirPortefeuilleMoi } from "./portefeuille";
import type { TableauDeBord } from "./types";

/**
 * Vue agrégée du portefeuille (accueil).
 *
 * GET /portefeuilles/moi renvoie directement soldeCotisation,
 * soldeEpargne, soldeBloque, fondsCaisseRetenu et retirable (calculés par le
 * serveur). Plus besoin de combiner deux requêtes.
 */
export async function obtenirTableauDeBord(): Promise<TableauDeBord> {
  return obtenirPortefeuilleMoi();
}
