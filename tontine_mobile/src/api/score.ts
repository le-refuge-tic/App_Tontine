import { requete } from "./client";
import type { ScoreFiabilite } from "./types";

/** GET /membres/moi/score — score de fiabilité du membre connecté et sa progression. */
export async function obtenirMonScore(): Promise<ScoreFiabilite> {
  const recu = await requete<ScoreFiabilite>("/membres/moi/score");
  // Serveur pas encore à jour (sans la progression) : erreur affichée, pas de plantage.
  if (!recu.seuils) throw new Error("Score reçu sans progression : serveur à mettre à jour.");
  return recu;
}
