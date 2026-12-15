import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";

/**
 * Heure et batterie du téléphone en blanc, pour les écrans à haut bleu nuit.
 * Seulement quand l'écran est affiché : les onglets restent montés derrière.
 */
export function BarreEtatClaire() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}
