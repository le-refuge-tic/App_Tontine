import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";

interface LigneApercuProps {
  label: string;
  valeur: string;
  couleur?: string;
  gras?: boolean;
}

/** Ligne « libellé … valeur » d'un aperçu de retrait. */
export function LigneApercu({ label, valeur, couleur, gras }: LigneApercuProps) {
  return (
    <View style={styles.ligne}>
      <Text style={[theme.typographie.corps2, styles.label]}>{label}</Text>
      <Text
        style={[
          gras ? theme.typographie.corps2Medium : theme.typographie.corps2,
          { color: couleur ?? theme.couleurs.textePrimaire },
        ]}
      >
        {valeur}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  label: {
    color: theme.couleurs.texteSecondaire,
    flex: 1,
  },
});
