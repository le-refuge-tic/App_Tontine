import { useCallback, useEffect } from "react";
import * as SecureStore from "expo-secure-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { NiveauScore } from "@/api/types";
import { NIVEAUX_SCORE } from "@/utils/niveauxScore";
import { useAuth } from "./useAuth";

const prefixeCle = "tontine_niveau_score_";

/**
 * Le membre vient-il d'atteindre un niveau jamais fêté ? Le plus haut niveau
 * déjà vu est gardé sur le téléphone, pour chaque membre : perdre puis
 * retrouver un niveau ne le fête pas deux fois. Première lecture sur ce
 * téléphone : le niveau est mémorisé sans rien fêter.
 */
export function useNouveauNiveau(niveau: NiveauScore | undefined): { nouveau: boolean; marquerVu: () => void } {
  const { membre } = useAuth();
  const qc = useQueryClient();
  const membreId = membre?.id;
  const rang = niveau ? NIVEAUX_SCORE[niveau].rang : -1;

  const { data: rangVu } = useQuery({
    queryKey: ["niveauScoreVu", membreId],
    // "" : rien de mémorisé. Lecture impossible : on ne fête rien.
    queryFn: () => SecureStore.getItemAsync(prefixeCle + membreId).then((v) => v ?? "", () => "4"),
    enabled: membreId !== undefined,
    staleTime: Infinity,
    networkMode: "always",
  });

  const marquerVu = useCallback(() => {
    if (membreId === undefined || rang < 0) return;
    qc.setQueryData(["niveauScoreVu", membreId], String(rang));
    SecureStore.setItemAsync(prefixeCle + membreId, String(rang)).catch(() => {});
  }, [qc, membreId, rang]);

  useEffect(() => {
    if (rangVu === "") marquerVu();
  }, [rangVu, marquerVu]);

  return { nouveau: !!rangVu && rang > Number(rangVu), marquerVu };
}
