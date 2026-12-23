import { StyleSheet, Text, View } from "react-native";
import { FeuilleBasse } from "@/components/FeuilleBasse";
import { ClavierCode } from "@/components/ClavierCode";
import { theme } from "@/theme";
import { LIB_CODE_RETRAIT_TITRE, LIB_CODE_RETRAIT_SOUS_TITRE } from "@/constants/libelles";
import { LONGUEUR_CODE_RETRAIT } from "@/utils/codeRetrait";

interface FeuilleCodeRetraitProps {
  visible: boolean;
  onFermer: () => void;
  erreur: string | null;
  cleReinit: number;
  onComplet: (code: string) => void;
  /** Rappel du retrait au-dessus du clavier (ex : « Retrait de 2 000 FCFA »). */
  resume?: string;
}

/** Feuille basse de saisie du code de retrait. */
export function FeuilleCodeRetrait({ visible, onFermer, erreur, cleReinit, onComplet, resume }: FeuilleCodeRetraitProps) {
  return (
    <FeuilleBasse visible={visible} onClose={onFermer}>
      {resume ? (
        <View style={styles.resume}>
          <Text style={[theme.typographie.corps2Medium, styles.resumeTexte]}>{resume}</Text>
        </View>
      ) : null}
      <ClavierCode
        longueur={LONGUEUR_CODE_RETRAIT}
        titre={LIB_CODE_RETRAIT_TITRE}
        sousTitre={LIB_CODE_RETRAIT_SOUS_TITRE}
        erreur={erreur}
        cleReinit={cleReinit}
        onComplet={onComplet}
        actif={visible}
      />
    </FeuilleBasse>
  );
}

const styles = StyleSheet.create({
  resume: {
    alignSelf: "center",
    backgroundColor: theme.couleurs.primaireTresClair,
    borderRadius: theme.rayons.pilule,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 12,
  },
  resumeTexte: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
});
