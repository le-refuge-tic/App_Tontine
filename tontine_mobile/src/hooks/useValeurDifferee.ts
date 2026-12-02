import { useEffect, useState } from "react";

/** Renvoie `valeur` seulement après `delaiMs` sans changement (saisie au clavier). */
export function useValeurDifferee<T>(valeur: T, delaiMs: number): T {
  const [differee, setDifferee] = useState(valeur);
  useEffect(() => {
    const minuteur = setTimeout(() => setDifferee(valeur), delaiMs);
    return () => clearTimeout(minuteur);
  }, [valeur, delaiMs]);
  return differee;
}
