import { requete } from "./client";
import type { ScoreFiabilite } from "./types";

/** GET /membres/moi/score — score de fiabilité actuel du membre connecté. */
export async function obtenirMonScore(): Promise<ScoreFiabilite> {
  return requete<ScoreFiabilite>("/membres/moi/score");
}
