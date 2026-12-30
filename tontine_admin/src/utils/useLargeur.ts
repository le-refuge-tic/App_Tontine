import { useEffect, useRef, useState } from "react";

/** Largeur d'un bloc, suivie quand la fenêtre change. 0 avant la première mesure. */
export function useLargeur() {
  const cadre = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(0);
  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const observateur = new ResizeObserver(([e]) => setLargeur(e?.contentRect.width ?? 0));
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);
  return { cadre, largeur };
}
