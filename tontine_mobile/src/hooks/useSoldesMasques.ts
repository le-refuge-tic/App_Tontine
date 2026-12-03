import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

/**
 * Masquage des soldes de l'accueil : masqués à chaque ouverture de l'app, et
 * remasqués dès que l'app quitte le premier plan (téléphone prêté, posé…).
 */
export function useSoldesMasques(): { masques: boolean; basculer: () => void } {
  const [masques, setMasques] = useState(true);

  useEffect(() => {
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat !== "active") setMasques(true);
    });
    return () => abonnement.remove();
  }, []);

  const basculer = useCallback(() => setMasques((m) => !m), []);
  return { masques, basculer };
}
