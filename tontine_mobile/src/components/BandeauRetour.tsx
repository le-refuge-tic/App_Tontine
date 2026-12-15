import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { theme } from "@/theme";
import { LIB_RETOUR } from "@/constants/libelles";
import { hapticLeger } from "@/utils/haptics";
import { Icone } from "./Icone";

interface Props {
  titre?: string;
  onRetour?: () => void;
}

export function BandeauRetour({ titre, onRetour }: Props) {
  return (
    <View style={styles.conteneur}>
      <Pressable
        onPress={() => {
          hapticLeger();
          if (onRetour) onRetour();
          else router.back();
        }}
        hitSlop={8}
        accessibilityLabel={LIB_RETOUR}
        accessibilityRole="button"
        style={({ pressed }) => [styles.boutonRond, pressed && styles.presse]}
      >
        <Icone nom="arrow-back" taille={22} couleur={theme.couleurs.textePrimaire} />
      </Pressable>
      {titre ? (
        <Text style={[theme.typographie.titre2, styles.titre]} numberOfLines={1} accessibilityRole="header">
          {titre}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  boutonRond: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.surface,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
  },
  presse: {
    opacity: 0.7,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
    flexShrink: 1,
  },
});
