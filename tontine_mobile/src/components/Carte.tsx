import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { theme } from "@/theme";
import { PRESSION, RELACHEMENT } from "@/constants/animations";
import { avecHapticLeger } from "@/utils/haptics";

interface Props {
  children: ReactNode;
  /** Au toucher, la carte devient un bouton (léger enfoncement + vibration). */
  onPress?: () => void;
  /** Dès que le doigt appuie : seulement pour précharger, jamais pour agir. */
  surAppui?: () => void;
  /** Lu par le lecteur d'écran quand la carte est cliquable. */
  accessibilityLabel?: string;
  /** Pas de padding interne (l'appelant gère). */
  sansPadding?: boolean;
  style?: ViewStyle;
}

export function Carte({ children, onPress, surAppui, accessibilityLabel, sansPadding = false, style }: Props) {
  const echelle = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: echelle.value }] }));
  const styleCarte = [
    styles.carte,
    sansPadding && styles.sansPadding,
    style,
  ];

  if (!onPress) return <View style={styleCarte}>{children}</View>;

  return (
    <Pressable
      onPress={() => avecHapticLeger(onPress)}
      onPressIn={() => {
        echelle.set(withTiming(0.98, PRESSION));
        surAppui?.();
      }}
      onPressOut={() => echelle.set(withTiming(1, RELACHEMENT))}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[styleCarte, anim]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: {
    backgroundColor: theme.couleurs.surface,
    borderRadius: theme.rayons.carte,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
    padding: 20,
  },
  sansPadding: {
    padding: 0,
  },
});
