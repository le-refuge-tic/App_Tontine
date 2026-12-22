import { ActivityIndicator, StyleSheet, Text } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ENTREE_MESSAGE, SORTIE_MESSAGE } from "@/constants/animations";
import { LIB_SERVEUR_REVEIL } from "@/constants/libelles";
import { useServeurEnReveil } from "@/hooks/useServeurEnReveil";
import { theme } from "@/theme";

/**
 * Bandeau en haut de l'écran pendant le réveil du serveur (Render endormi) :
 * le membre sait que l'app attend le serveur, pas son réseau. Ne bloque
 * aucun toucher ; disparaît dès la première réponse du serveur.
 */
export function BandeauReveilServeur({ masque = false }: { masque?: boolean }) {
  const enReveil = useServeurEnReveil();
  const { top } = useSafeAreaInsets();
  if (!enReveil || masque) return null;

  return (
    <Animated.View
      entering={ENTREE_MESSAGE}
      exiting={SORTIE_MESSAGE}
      pointerEvents="none"
      style={[styles.bandeau, { top: top + 8 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator size="small" color={theme.couleurs.blanc} />
      <Text style={[theme.typographie.corps2Medium, styles.texte]}>{LIB_SERVEUR_REVEIL}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    position: "absolute",
    left: theme.espacements.contenu,
    right: theme.espacements.contenu,
    zIndex: 200,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.rayons.champ,
    backgroundColor: theme.couleurs.primaire,
  },
  texte: {
    flex: 1,
    color: theme.couleurs.blanc,
  },
});
