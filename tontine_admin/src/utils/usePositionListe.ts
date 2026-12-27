import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { ONGLETS } from "../constants/navigation";
import { hauteurNotee, noterPosition } from "./positions";

const LISTES = new Set(ONGLETS.map((o) => o.vers));
/** Au-delà, la liste a changé ou le serveur dort : on laisse la page où elle est. */
const DELAI_RETOUR_MS = 5000;
const GESTES = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** Retient les filtres et le défilement des pages du menu, et les remet au retour. */
export function usePositionListe(): void {
  const { pathname, search } = useLocation();

  useLayoutEffect(() => {
    if (LISTES.has(pathname)) noterPosition(pathname, { filtres: search });
  }, [pathname, search]);

  useLayoutEffect(() => {
    if (!LISTES.has(pathname)) {
      window.scrollTo(0, 0);
      return;
    }
    const cible = hauteurNotee(pathname);
    let retour = cible > 0;
    window.scrollTo(0, cible);

    // Tant que la liste charge, la page est trop courte : on réessaie quand elle grandit.
    const finir = () => {
      retour = false;
      tailles.disconnect();
      clearTimeout(minuteur);
      for (const g of GESTES) window.removeEventListener(g, finir);
    };
    const tailles = new ResizeObserver(() => {
      window.scrollTo(0, cible);
      if (Math.abs(window.scrollY - cible) < 2) finir();
    });
    const minuteur = setTimeout(finir, DELAI_RETOUR_MS);
    if (retour) {
      tailles.observe(document.body);
      for (const g of GESTES) window.addEventListener(g, finir, { passive: true });
    }

    const noter = () => {
      if (!retour) noterPosition(pathname, { haut: Math.round(window.scrollY) });
    };
    window.addEventListener("scroll", noter, { passive: true });
    return () => {
      finir();
      window.removeEventListener("scroll", noter);
    };
  }, [pathname]);
}
