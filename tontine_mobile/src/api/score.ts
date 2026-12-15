import { EST_MODE_DEMO } from "@/constants/env";
import { delaiDemo, scoreDemo } from "./fixtures";
import { requete } from "./client";
import type { ScoreFiabilite } from "./types";

/** GET /membres/moi/score — score de fiabilité actuel du membre connecté. */
export async function obtenirMonScore(): Promise<ScoreFiabilite> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return scoreDemo;
  }
  return requete<ScoreFiabilite>("/membres/moi/score");
}
