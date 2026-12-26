import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import type { Notification, TypeNotification } from "@/api/types";
import { useToast, type TypeToast } from "@/components/Toast";
import { LIB_NOUVELLES_NOTIFICATIONS } from "@/constants/libelles";
import { lireDerniereVue, memoriserDerniereVue } from "@/utils/notificationsVues";
import { ouvrirNotification } from "@/utils/ouvrirNotification";
import { useAuth } from "./useAuth";
import { clesRequetes, useInvaliderDonnees, useMarquerLue, useNotifications } from "./useRequetes";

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
 * (à l'ouverture de l'app : arrivée pendant qu'elle était fermée, pas encore lue) :
 * - KYC : recharge le membre et `/kyc/moi` (bandeau, Paramètres, plafond) ;
 * - dépôt confirmé, retrait effectué, nouvelle d'un groupe : recharge soldes, cycle, transactions ;
 * - affiche son texte en haut de l'écran (un résumé si plusieurs d'un coup) ;
 *   le toucher ouvre l'écran concerné.
 */
export function useSuiviNotifications(): void {
  const { membre, rafraichirMembre } = useAuth();
  const actif = membre !== null && membre.role !== "admin";
  const { data } = useNotifications(actif);
  const qc = useQueryClient();
  const invaliderDonnees = useInvaliderDonnees();
  const { afficher } = useToast();
  const { mutate: marquerLue } = useMarquerLue();

  const membreId = actif ? membre.id : null;
  // Dernière notification déjà montrée ; null tant que le téléphone ne l'a pas dite.
  const [memoire, setMemoire] = useState<{ membreId: number; derniere: number | null } | null>(null);
  useEffect(() => {
    if (membreId === null) return;
    let garder = true;
    void lireDerniereVue(membreId).then((derniere) => {
      if (garder) setMemoire({ membreId, derniere });
    });
    return () => {
      garder = false;
    };
  }, [membreId]);

  // Identifiants déjà vus ; null = premier chargement pas encore reçu.
  const connues = useRef<Set<number> | null>(null);
  const membreSuivi = useRef<number | null>(null);

  useEffect(() => {
    // Autre compte (ou déconnexion) : on repart de zéro.
    if (membreSuivi.current !== membreId) {
      membreSuivi.current = membreId;
      connues.current = null;
    }
    if (membreId === null || !data || memoire?.membreId !== membreId) return;

    const vues = connues.current;
    // Ouverture de l'app : celles arrivées pendant qu'elle était fermée, pas encore lues.
    const { derniere } = memoire;
    const nouvelles = vues
      ? data.filter((n) => !vues.has(n.id))
      : derniere === null
        ? []
        : data.filter((n) => n.id > derniere && !n.lue);
    connues.current = new Set([...(vues ?? []), ...data.map((n) => n.id)]);
    if (data.length > 0) memoriserDerniereVue(membreId, Math.max(...connues.current));
    if (nouvelles.length === 0) return;

    // À l'ouverture, tout vient d'être chargé : rien à recharger.
    if (vues) {
      if (nouvelles.some(estKyc)) {
        void rafraichirMembre().catch(() => undefined);
        void qc.invalidateQueries({ queryKey: clesRequetes.monKyc });
      }
      if (nouvelles.some(toucheAuxSoldes)) invaliderDonnees();
    }

    if (nouvelles.length === 1) {
      const n = nouvelles[0]!;
      afficher(n.message, TYPE_TOAST[n.type] ?? "info", () => {
        marquerLue(n.id);
        if (!ouvrirNotification(n)) router.push("/notifications");
      });
    } else {
      afficher(LIB_NOUVELLES_NOTIFICATIONS(nouvelles.length), "info", () => router.push("/notifications"));
    }
  }, [data, membreId, memoire, rafraichirMembre, qc, invaliderDonnees, afficher, marquerLue]);
}
