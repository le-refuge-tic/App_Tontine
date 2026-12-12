import { estLienRetourPaiement } from "@/utils/paiement";

/**
 * Liens entrants dans l'application (fichier spécial d'Expo Router).
 *
 * Le lien de retour de paiement (`.../paiement-retour`) ne correspond à aucun
 * écran : il sert seulement à fermer le navigateur de paiement. On ne navigue
 * donc pas (`null` = rester sur l'écran en cours, qui attend la confirmation).
 * Si l'app avait été fermée entre-temps, on ouvre l'accueil.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    // Trace de diagnostic (développement seulement) : lien reçu par l'app.
    if (__DEV__) console.log("[LIEN ENTRANT]", { path, initial });
    if (estLienRetourPaiement(path)) {
      return initial ? "/" : null;
    }
    return path;
  } catch {
    return initial ? "/" : null;
  }
}
