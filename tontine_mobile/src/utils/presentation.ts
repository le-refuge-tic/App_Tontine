import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

/**
 * Mémorise si l'écran de présentation (premier lancement) a déjà été vu.
 *
 * - "chargement" : la valeur n'est pas encore lue sur le téléphone ;
 * - "a_voir"     : jamais vue, la redirection envoie vers /presentation ;
 * - "vue"        : déjà vue, plus jamais affichée.
 *
 * Partagé entre le portail de navigation (_layout) et l'écran lui-même
 * grâce à un petit magasin + useSyncExternalStore (aucune dépendance en plus).
 */
export type EtatPresentation = "chargement" | "a_voir" | "vue";

const CLE_PRESENTATION_VUE = "tontine_presentation_vue";

let etatActuel: EtatPresentation = "chargement";
const abonnes = new Set<() => void>();

function changerEtat(nouvel: EtatPresentation): void {
  etatActuel = nouvel;
  abonnes.forEach((rappel) => rappel());
}

function sAbonner(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

function lireEtat(): EtatPresentation {
  return etatActuel;
}

/** Lecture unique au démarrage. En cas d'erreur, on ne bloque pas l'utilisateur. */
let lectureLancee = false;
function lancerLecture(): void {
  if (lectureLancee) return;
  lectureLancee = true;
  SecureStore.getItemAsync(CLE_PRESENTATION_VUE)
    .then((valeur) => changerEtat(valeur === "1" ? "vue" : "a_voir"))
    .catch(() => changerEtat("vue"));
}

/** État de la présentation, mis à jour automatiquement. */
export function useEtatPresentation(): EtatPresentation {
  lancerLecture();
  return useSyncExternalStore(sAbonner, lireEtat, lireEtat);
}

/** À appeler quand l'utilisateur termine ou passe la présentation. */
export async function marquerPresentationVue(): Promise<void> {
  changerEtat("vue");
  await SecureStore.setItemAsync(CLE_PRESENTATION_VUE, "1").catch(() => {});
}

/** Fait réapparaître la présentation (Paramètres, outils de test). */
export async function reinitialiserPresentation(): Promise<void> {
  await SecureStore.deleteItemAsync(CLE_PRESENTATION_VUE).catch(() => {});
  changerEtat("a_voir");
}
