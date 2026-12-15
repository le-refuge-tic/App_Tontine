import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { dateJourLocalISO } from "@/utils/dates";

/**
 * Date du jour (AAAA-MM-JJ, fuseau du pays), relue à chaque retour dans l'app :
 * une page laissée ouverte jusqu'au lendemain ne garde pas la date de la veille.
 */
export function useAujourdhui(): string {
  const [aujourdhui, setAujourdhui] = useState(dateJourLocalISO);

  useEffect(() => {
    const abonnement = AppState.addEventListener("change", (etat) => {
      if (etat === "active") setAujourdhui(dateJourLocalISO());
    });
    return () => abonnement.remove();
  }, []);

  return aujourdhui;
}
