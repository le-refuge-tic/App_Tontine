import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { hapticSelection } from "@/utils/haptics";

interface SectionTitreProps {
  titre: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Titre de section avec lien d'action facultatif (ex : « Tout voir »). */
export function SectionTitre({ titre, actionLabel, onAction }: SectionTitreProps) {
  return (
    <View style={styles.conteneur}>
      <Text style={[theme.typographie.titre3, styles.titre]} accessibilityRole="header">
        {titre}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={() => {
            hapticSelection();
            onAction();
          }}
          hitSlop={12}
          accessibilityRole="link"
          style={({ pressed }) => pressed && styles.presse}
        >
          <Text style={[theme.typographie.corps2Medium, styles.action]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  action: {
    color: theme.couleurs.primaire,
  },
  presse: {
    opacity: 0.6,
  },
});
