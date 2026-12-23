import { useState } from "react";
import type { DateEnParties } from "@/utils/kyc";
import { CalendrierDateNaissance } from "./CalendrierDateNaissance";
import { FeuilleBasse } from "./FeuilleBasse";

export interface PropsFenetreDateNaissance {
  visible: boolean;
  valeur: DateEnParties;
  /** Année la plus récente proposée (ex. année en cours − âge minimum). */
  anneeMax: number;
  onChoisir: (date: DateEnParties) => void;
  onFermer: () => void;
}

/**
 * Choix de la date de naissance hors Android (iPhone, web) : calendrier de
 * l'app dans une feuille basse. Sur Android, Expo prend à la place
 * `FenetreDateNaissance.android.tsx` (calendrier du système).
 */
export function FenetreDateNaissance({ visible, valeur, anneeMax, onChoisir, onFermer }: PropsFenetreDateNaissance) {
  // Change à chaque ouverture : le calendrier repart de la date choisie.
  const [ouverture, setOuverture] = useState(0);
  const [etaitVisible, setEtaitVisible] = useState(visible);
  if (visible !== etaitVisible) {
    setEtaitVisible(visible);
    if (visible) setOuverture((n) => n + 1);
  }

  return (
    <FeuilleBasse visible={visible} onClose={onFermer}>
      <CalendrierDateNaissance key={ouverture} valeur={valeur} anneeMax={anneeMax} onChoisir={onChoisir} />
    </FeuilleBasse>
  );
}
