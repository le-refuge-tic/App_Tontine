import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Filtres gardés dans l'adresse de la page : le bouton « retour » du navigateur
 * les retrouve. Changer un filtre ramène à la page 1.
 */
export function useFiltres() {
  const [params, setParams] = useSearchParams();
  const lire = (cle: string) => params.get(cle) ?? "";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const changer = useCallback(
    (valeurs: Record<string, string | number>) => {
      setParams(
        (avant) => {
          const suivant = new URLSearchParams(avant);
          if (!("page" in valeurs)) suivant.delete("page");
          for (const [cle, valeur] of Object.entries(valeurs)) {
            if (valeur === "" || (cle === "page" && valeur === 1)) suivant.delete(cle);
            else suivant.set(cle, String(valeur));
          }
          return suivant;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  const effacer = useCallback(() => setParams({}, { replace: true }), [setParams]);

  return { lire, page, changer, effacer };
}

/** Valeur venue de l'adresse : ignorée si elle ne fait pas partie des choix. */
export const choixValide = <T extends string>(valeur: string, choix: Record<T, unknown>): T | "" =>
  valeur in choix ? (valeur as T) : "";
