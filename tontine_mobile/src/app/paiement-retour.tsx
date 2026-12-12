import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { theme } from "@/theme";

/**
 * Écran de secours du retour de paiement (`.../paiement-retour`).
 *
 * Normalement, `+native-intent.tsx` empêche toute navigation vers ce lien.
 * Si le lien arrive quand même jusqu'au routeur, on revient aussitôt à
 * l'écran précédent (celui qui attend la confirmation du paiement), ou à
 * l'accueil s'il n'y en a pas. Évite l'écran « Unmatched Route ».
 */
export default function EcranRetourPaiement() {
  const router = useRouter();

  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  return (
    <View style={styles.conteneur}>
      <ActivityIndicator color={theme.couleurs.primaire} />
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.fond,
  },
});
