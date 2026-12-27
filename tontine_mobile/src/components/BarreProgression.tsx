import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AVANCEE_BARRE } from "@/constants/animations";
import { theme } from "@/theme";

interface Props {
  /** Progression entre 0 et 1. */
  valeur: number;
  hauteur?: number;
  couleurRemplissage?: string;
  couleurFond?: string;
}

/**
 * Barre qui avance jusqu'à sa nouvelle valeur. L'avancée attend que l'écran
 * soit visible : après un dépôt, le membre la voit en revenant sur la page.
 */
export function BarreProgression({
  valeur,
  hauteur = 6,
  couleurRemplissage = theme.couleurs.primaire,
  couleurFond = theme.couleurs.bordure,
}: Props) {
  const v = Math.min(1, Math.max(0, valeur));
  const avancee = useSharedValue(v);
  useFocusEffect(
    useCallback(() => {
      avancee.set(withTiming(v, AVANCEE_BARRE));
    }, [v, avancee]),
  );
  const largeur = useAnimatedStyle(() => ({ width: `${avancee.get() * 100}%` }));
  return (
    <View style={[styles.piste, { height: hauteur, backgroundColor: couleurFond }]}>
      <Animated.View style={[styles.remplissage, { backgroundColor: couleurRemplissage }, largeur]} />
    </View>
  );
}

const styles = StyleSheet.create({
  piste: {
    borderRadius: 999,
    overflow: "hidden",
    width: "100%",
  },
  remplissage: {
    height: "100%",
    borderRadius: 999,
  },
});
