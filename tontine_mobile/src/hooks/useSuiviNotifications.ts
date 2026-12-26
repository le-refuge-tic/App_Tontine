import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Notification, TypeNotification } from "@/api/types";
import { useToast, type TypeToast } from "@/components/Toast";
import { LIB_NOUVELLES_NOTIFICATIONS } from "@/constants/libelles";
import { useAuth } from "./useAuth";
import { clesRequetes, useInvaliderDonnees, useNotifications } from "./useRequetes";

/** Couleur du message en haut de l'écran, selon le type de notification. */
const TYPE_TOAST: Record<TypeNotification, TypeToast> = {
  depot_confirme: "succes",
  retrait_effectue: "succes",
  kyc_verifie: "succes",
  kyc_refuse: "erreur",
  rappel_paiement: "info",
  fin_cycle: "info",
};

const estKyc = (n: Notification) => n.type === "kyc_verifie" || n.type === "kyc_refuse";
const toucheAuxSoldes = (n: Notification) =>
  n.type === "depot_confirme" || n.type === "retrait_effectue" || n.groupeId !== null;

/**
 * Suit les notifications partout dans l'app (monté une fois dans `_layout.tsx`),
 * pour un membre connecté (pas l'administrateur). La liste est revérifiée
 * toutes les 30 s par useNotifications. Pour chaque notification **nouvelle**
 * (pas celles déjà là au premier chargement) :
 * - KYC : recharge le membre et `/kyc/moi` (bandeau, Paramètres, plafond) ;
 * - dépôt confirmé, retrait effectué, nouvelle d'un groupe : recharge soldes, cycle, transactions ;
 * - affiche son texte en haut de l'écran (un résumé si plusieurs d'un coup).
 */
export function useSuiviNotifications(): void {
  const { membre, rafraichirMembre } = useAuth();
  const actif = membre !== null && membre.role !== "admin";
  const { data } = useNotifications(actif);
  const qc = useQueryClient();
  const invaliderDonnees = useInvaliderDonnees();
  const { afficher } = useToast();

  // Identifiants déjà vus ; null = premier chargement pas encore reçu.
  const connues = useRef<Set<number> | null>(null);
  const membreId = membre?.id ?? null;
  const membreSuivi = useRef<number | null>(null);

  useEffect(() => {
    // Autre compte (ou déconnexion) : on repart de zéro.
    if (membreSuivi.current !== membreId) {
      membreSuivi.current = membreId;
      connues.current = null;
    }
    if (!actif || !data) return;

    if (connues.current === null) {
      connues.current = new Set(data.map((n) => n.id));
      return;
    }
    const vues = connues.current;
    const nouvelles = data.filter((n) => !vues.has(n.id));
    if (nouvelles.length === 0) return;
    nouvelles.forEach((n) => vues.add(n.id));

    if (nouvelles.some(estKyc)) {
      void rafraichirMembre().catch(() => undefined);
      void qc.invalidateQueries({ queryKey: clesRequetes.monKyc });
    }
    if (nouvelles.some(toucheAuxSoldes)) invaliderDonnees();

    if (nouvelles.length === 1) {
      const n = nouvelles[0]!;
      afficher(n.message, TYPE_TOAST[n.type] ?? "info");
    } else {
      afficher(LIB_NOUVELLES_NOTIFICATIONS(nouvelles.length), "info");
    }
  }, [data, actif, membreId, rafraichirMembre, qc, invaliderDonnees, afficher]);
}
