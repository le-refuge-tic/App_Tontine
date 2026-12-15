import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { theme } from "@/theme";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";

interface Props {
  coche: boolean;
  onChange: (coche: boolean) => void;
  /** Texte à droite de la case (peut contenir des liens : `Text` avec `onPress`). */
  children: ReactNode;
  /** Bordure rouge quand l'acceptation manque. */
  enErreur?: boolean;
  /** Libellé lu par le lecteur d'écran. */
  libelleAccessibilite: string;
}

/** Case à cocher avec son texte. Toucher la case ou le texte change l'état. */
export function CaseACocher({ coche, onChange, children, enErreur = false, libelleAccessibilite }: Props) {
  const basculer = () => {
    hapticSelection();
    onChange(!coche);
  };
  return (
    <Pressable
      onPress={basculer}
      style={styles.ligne}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: coche }}
      accessibilityLabel={libelleAccessibilite}
      hitSlop={6}
    >
      <View
        style={[
          styles.case,
          coche && styles.caseCochee,
          enErreur && !coche && styles.caseErreur,
        ]}
      >
        {coche && <Icone nom="checkmark" taille={16} couleur={theme.couleurs.texteSurDecision} />}
      </View>
      <View style={styles.texte}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ligne: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 4,
  },
  case: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.couleurs.texteSecondaire,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  caseCochee: {
    backgroundColor: theme.couleurs.decision,
    borderColor: theme.couleurs.decision,
  },
  caseErreur: {
    borderColor: theme.couleurs.danger,
  },
  texte: {
    flex: 1,
  },
});
