import { useEffect, useMemo, useState } from "react";
import type { MoyenPaiement } from "@/api/types";
import { LIB_MOBILE_MONEY } from "@/constants/libelles";
import { enregistrerDernierMoyenRetrait, lireDernierMoyenRetrait } from "@/utils/preferencesLocales";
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
 * Moyen de paiement choisi pour un retrait. Présélection : le dernier utilisé
 * sur ce téléphone par ce membre, sinon le premier de la liste.
 * Sans moyen connu, `moyenChoisi` est null : le serveur laisse alors FedaPay
 * détecter l'opérateur.
 */
export function useMoyenRetrait() {
  const { membre } = useAuth();
  const { retrait } = useMoyensPaiement();
  const [idChoisi, setIdChoisi] = useState<number | null>(null);
  const [dernierId, setDernierId] = useState<number | null>(null);
  const membreId = membre?.id ?? null;

  useEffect(() => {
    if (membreId === null) return;
    let actif = true;
    void lireDernierMoyenRetrait(membreId).then((id) => {
      if (actif) setDernierId(id);
    });
    return () => {
      actif = false;
    };
  }, [membreId]);

  const moyenChoisi: MoyenPaiement | null =
    retrait.find((m) => m.id === idChoisi) ?? retrait.find((m) => m.id === dernierId) ?? retrait[0] ?? null;

  return {
    moyens: retrait,
    moyenChoisi,
    choisir: setIdChoisi,
    /** Nom affiché dans les textes (« Retirer vers … »). */
    nomMoyen: moyenChoisi?.libelle ?? LIB_MOBILE_MONEY,
    /** À appeler quand le retrait est envoyé : retient le moyen pour la prochaine fois. */
    memoriser: () => {
      if (membreId !== null && moyenChoisi) enregistrerDernierMoyenRetrait(membreId, moyenChoisi.id);
    },
  };
}
