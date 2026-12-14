import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { usePreference } from "@/utils/preferencesAffichage";

/**
 * Masquage des soldes de l'accueil. Le réglage « Masquer les soldes » décide de
 * l'état à l'ouverture ; l'œil le change jusqu'à ce que l'app quitte le premier
 * plan (téléphone prêté, posé…), puis le réglage s'applique de nouveau.
 */
export function useSoldesMasques(): { masques: boolean; basculer: () => void } {
  const masquesParDefaut = usePreference("masquerSoldes");
  // null = l'œil n'a pas été touché depuis l'ouverture.
  const [choix, setChoix] = useState<boolean | null>(null);
  const masques = choix ?? masquesParDefaut;

  useEffect(() => {
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat !== "active") setChoix(null);
    });
    return () => abonnement.remove();
  }, []);

  const basculer = useCallback(() => setChoix(!masques), [masques]);
  return { masques, basculer };
}
