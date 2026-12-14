import { useEffect } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { EST_MODE_DEMO } from "@/constants/env";
import { useCycleEnCours, useProchainCycle } from "./useRequetes";
import { PREFIXE_RAPPEL_FIN_CYCLE, programmerRappelsFinCycle } from "@/utils/rappelsFinCycle";

/**
 * Tient à jour les rappels « nouveau cycle ? » du téléphone selon le cycle en
 * cours, et ouvre l'écran « Nouveau cycle » quand le membre touche un rappel.
 */
export function useRappelsFinCycle(): void {
  const cycle = useCycleEnCours();
  const prochain = useProchainCycle();
  const reponse = Notifications.useLastNotificationResponse();

  const pret = cycle.isSuccess && prochain.isSuccess;
  // Rien à rappeler sans cycle en cours, ou si le cycle suivant est déjà lancé.
  const dateFin = pret && cycle.data && !prochain.data ? cycle.data.dateFin : null;
  const joursRappel = cycle.data?.joursRappel.join(",") ?? "";

  useEffect(() => {
    // Mode démo : dates figées dans le passé, pas de vraies notifications.
    if (EST_MODE_DEMO || !pret) return;
    void programmerRappelsFinCycle(dateFin, joursRappel ? joursRappel.split(",").map(Number) : []);
  }, [pret, dateFin, joursRappel]);

  useEffect(() => {
    if (!reponse?.notification.request.identifier.startsWith(PREFIXE_RAPPEL_FIN_CYCLE)) return;
    Notifications.clearLastNotificationResponse();
    router.push("/nouveau-cycle");
  }, [reponse]);
}
