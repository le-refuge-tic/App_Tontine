import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { epargnes, groupes, rapport, retraits } from "@/api";
import { maintenantComposants, moisISO } from "@/utils/dates";
import { clesGroupes } from "./useGroupes";
import { clesRequetes } from "./useRequetes";

/**
 * Une fois l'accueil chargé, lit en arrière-plan ce que montrent les autres
 * onglets : ils s'ouvrent sans attente. Une donnée récente n'est pas relue.
 */
export function usePrechargementOnglets(pret: boolean): void {
  const qc = useQueryClient();
  useEffect(() => {
    if (!pret) return;
    const mois = moisISO(maintenantComposants());
    void qc.prefetchQuery({ queryKey: clesRequetes.epargnes, queryFn: () => epargnes.listerEpargnes() });
    void qc.prefetchQuery({ queryKey: clesRequetes.cyclesRetrait, queryFn: () => retraits.cyclesRetirables() });
    void qc.prefetchQuery({ queryKey: clesGroupes.liste, queryFn: groupes.listerGroupes });
    void qc.prefetchQuery({
      queryKey: clesRequetes.rapport(mois, "tout"),
      queryFn: () => rapport.obtenirRapport(mois, "tout"),
    });
  }, [pret, qc]);
}
