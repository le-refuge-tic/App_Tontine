import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { ClavierCode } from "./ClavierCode";
import {
  LIB_CHOISIR_CODE,
  LIB_CODES_DIFFERENTS,
  LIB_CODE_DEMANDE_RETRAIT,
  LIB_CODE_TROP_SIMPLE,
  LIB_CONFIRMER_CODE,
  LIB_CONFIRMER_CODE_SOUS_TITRE,
} from "@/constants/libelles";
import { theme } from "@/theme";
import { estCodeTropSimple, LONGUEUR_CODE_RETRAIT } from "@/utils/codeRetrait";
import { hapticErreur } from "@/utils/haptics";

interface Props {
  /** Appelé quand le code a été saisi deux fois à l'identique. */
  onValide: (code: string) => void;
  /** Envoi en cours : le clavier est remplacé par un indicateur. */
  enCours?: boolean;
}

/** Choix d'un nouveau code de retrait, saisi deux fois pour éviter une erreur de frappe. */
export function ChoixCodeRetrait({ onValide, enCours = false }: Props) {
  const [premier, setPremier] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [cleReinit, setCleReinit] = useState(0);

  const recommencer = (message: string | null, code: string | null) => {
    setErreur(message);
    setPremier(code);
    setCleReinit((n) => n + 1);
    if (message) hapticErreur();
  };

  const surComplet = (code: string) => {
    if (premier === null) {
      if (estCodeTropSimple(code)) recommencer(LIB_CODE_TROP_SIMPLE, null);
      else recommencer(null, code);
    } else if (code !== premier) {
      recommencer(LIB_CODES_DIFFERENTS, null);
    } else {
      onValide(code);
    }
  };

  if (enCours) {
    return (
      <View style={styles.attente}>
        <ActivityIndicator size="large" color={theme.couleurs.primaire} />
      </View>
    );
  }

  return (
    <ClavierCode
      longueur={LONGUEUR_CODE_RETRAIT}
      titre={premier === null ? LIB_CHOISIR_CODE : LIB_CONFIRMER_CODE}
      sousTitre={premier === null ? LIB_CODE_DEMANDE_RETRAIT : LIB_CONFIRMER_CODE_SOUS_TITRE}
      erreur={erreur}
      cleReinit={cleReinit}
      onComplet={surComplet}
    />
  );
}

const styles = StyleSheet.create({
  attente: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
  },
});
