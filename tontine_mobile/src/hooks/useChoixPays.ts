import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { pays as apiPays } from "@/api";
import type { Pays } from "@/api/types";
import { lireDernierPays } from "@/utils/preferencesLocales";
import { clesRequetes } from "./useRequetes";

/** La liste des pays change rarement : on la garde 1 h avant de la redemander. */
const DUREE_FRAICHEUR_PAYS_MS = 60 * 60 * 1000;

/**
 * Liste des pays ouverts (GET /pays) et pays choisi à l'écran.
 * Présélection : le dernier pays choisi sur ce téléphone, sinon le premier
 * de la liste.
 */
export function useChoixPays() {
  const requete = useQuery({
    queryKey: clesRequetes.pays,
    queryFn: () => apiPays.listerPays(),
    staleTime: DUREE_FRAICHEUR_PAYS_MS,
  });
  const listePays = requete.data ?? [];

  const [codeChoisi, setCodeChoisi] = useState<string | null>(null);
  const [dernierCode, setDernierCode] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let actif = true;
    void lireDernierPays().then((code) => {
      if (actif) setDernierCode(code);
    });
    return () => {
      actif = false;
    };
  }, []);

  const paysChoisi: Pays | null =
    listePays.find((p) => p.code === codeChoisi) ??
    listePays.find((p) => p.code === dernierCode) ??
    (dernierCode === undefined ? null : (listePays[0] ?? null));

  return {
    listePays,
    paysChoisi,
    choisirPays: setCodeChoisi,
    /** Vrai tant que la liste ou le dernier choix ne sont pas encore lus. */
    chargement: paysChoisi === null && !requete.isError,
    /** Échec définitif du chargement de la liste. */
    enErreur: requete.isError && !requete.isFetching && listePays.length === 0,
    relancer: () => void requete.refetch(),
  };
}
