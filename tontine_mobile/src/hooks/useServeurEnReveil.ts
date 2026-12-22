import { useSyncExternalStore } from "react";
import { abonnerEtatServeur, serveurEnReveil } from "@/api/etatServeur";

/** Vrai pendant que le serveur se réveille (voir `api/etatServeur.ts`). */
export function useServeurEnReveil(): boolean {
  return useSyncExternalStore(abonnerEtatServeur, serveurEnReveil);
}
