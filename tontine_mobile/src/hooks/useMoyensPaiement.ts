import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import type { MoyenPaiement } from "@/api/types";
import { LIB_MOBILE_MONEY } from "@/constants/libelles";
import { enregistrerDernierMoyen, lireDernierMoyen, type UsageMoyen } from "@/utils/preferencesLocales";
import { useAuth } from "./useAuth";

/**
 * Moyens de paiement actifs du pays du membre (fournis par GET /auth/moi),
 * séparés entre dépôts (collecte) et retraits.
 * Liste vide si le pays n'est pas encore chargé.
 */
export function useMoyensPaiement() {
  const { membre } = useAuth();
  return useMemo(() => {
    const moyens = membre?.pays?.moyensPaiement ?? [];
    return {
      collecte: moyens.filter((m) => m.collecte),
      retrait: moyens.filter((m) => m.retrait),
    };
  }, [membre]);
}

/**
 * Moyen de paiement choisi pour un retrait. Sans moyen connu, `moyenChoisi`
 * est null : le serveur laisse alors FedaPay détecter l'opérateur.
 */
export function useMoyenRetrait() {
  return useMoyenMemorise("retrait", useMoyensPaiement().retrait);
}

/** Moyen de paiement choisi pour un dépôt. */
export function useMoyenDepot() {
  return useMoyenMemorise("depot", useMoyensPaiement().collecte);
}

/**
 * Choix d'un moyen parmi `moyens`. Présélection : le dernier utilisé sur ce
 * téléphone par ce membre pour cette opération, sinon le premier de la liste.
 */
function useMoyenMemorise(usage: UsageMoyen, moyens: MoyenPaiement[]) {
  const { membre } = useAuth();
  const [idChoisi, setIdChoisi] = useState<number | null>(null);
  const [dernierId, setDernierId] = useState<number | null>(null);
  const membreId = membre?.id ?? null;

  // Relu à chaque retour sur l'écran : les onglets restent montés, et le moyen a
  // pu changer ailleurs (Paramètres, dépôt sur un projet). Il remplace alors un
  // choix fait plus tôt sur cet écran.
  useFocusEffect(
    useCallback(() => {
      if (membreId === null) return;
      let actif = true;
      void lireDernierMoyen(usage, membreId).then((id) => {
        if (!actif || id === dernierId) return;
        setDernierId(id);
        setIdChoisi(null);
      });
      return () => {
        actif = false;
      };
    }, [usage, membreId, dernierId]),
  );

  const moyenChoisi: MoyenPaiement | null =
    moyens.find((m) => m.id === idChoisi) ?? moyens.find((m) => m.id === dernierId) ?? moyens[0] ?? null;

  return {
    moyens,
    moyenChoisi,
    choisir: setIdChoisi,
    /** Page Paramètres : choisit et retient le moyen sans attendre une opération. */
    choisirParDefaut: (id: number) => {
      setIdChoisi(id);
      if (membreId !== null) enregistrerDernierMoyen(usage, membreId, id);
    },
    /** Nom affiché dans les textes (« Retirer vers … »). */
    nomMoyen: moyenChoisi?.libelle ?? LIB_MOBILE_MONEY,
    /** À appeler quand l'opération est envoyée : retient le moyen pour la prochaine fois. */
    memoriser: () => {
      if (membreId !== null && moyenChoisi) enregistrerDernierMoyen(usage, membreId, moyenChoisi.id);
    },
  };
}
