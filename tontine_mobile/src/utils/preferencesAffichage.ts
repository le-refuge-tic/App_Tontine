import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

/**
 * Réglages oui/non gardés sur le téléphone (page Paramètres). Ils concernent
 * l'appareil, pas le compte : le serveur ne les connaît pas. Actifs par défaut.
 */
export type PreferenceAffichage = "masquerSoldes" | "vibrations";

const CLES: Record<PreferenceAffichage, string> = {
  masquerSoldes: "tontine_pref_masquer_soldes",
  vibrations: "tontine_pref_vibrations",
};

const valeurs: Record<PreferenceAffichage, boolean> = { masquerSoldes: true, vibrations: true };
const abonnes = new Set<() => void>();

function changer(preference: PreferenceAffichage, valeur: boolean): void {
  if (valeurs[preference] === valeur) return;
  valeurs[preference] = valeur;
  abonnes.forEach((rappel) => rappel());
}

function sAbonner(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

/** À appeler une fois au démarrage de l'application. */
export async function restaurerPreferences(): Promise<void> {
  await Promise.all(
    (Object.keys(CLES) as PreferenceAffichage[]).map(async (preference) => {
      const valeur = await SecureStore.getItemAsync(CLES[preference]).catch(() => null);
      if (valeur !== null) changer(preference, valeur === "1");
    }),
  );
}

/** Lecture directe, hors composant (ex : vibrations). */
export function lirePreference(preference: PreferenceAffichage): boolean {
  return valeurs[preference];
}

export function enregistrerPreference(preference: PreferenceAffichage, valeur: boolean): void {
  changer(preference, valeur);
  SecureStore.setItemAsync(CLES[preference], valeur ? "1" : "0").catch(() => {});
}

/** Valeur d'un réglage, mise à jour automatiquement. */
export function usePreference(preference: PreferenceAffichage): boolean {
  const lire = () => valeurs[preference];
  return useSyncExternalStore(sAbonner, lire, lire);
}
