import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { theme } from "@/theme";

/** Montée : décélération douce, sans rebond (un ressort dépassait sa position). */
const OUVERTURE = { duration: 280, easing: Easing.out(Easing.cubic) };
/** Descente : un peu plus rapide, accélère en sortant. */
const FERMETURE = { duration: 220, easing: Easing.in(Easing.cubic) };

interface Props {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Feuille basse (bottom sheet) : modal transparent + carte en bas.
 *
 * `progression` va de 0 (cachée, hors écran) à 1 (ouverte) et pilote à la fois
 * la feuille et le voile. Le Modal reste monté pendant l'animation de
 * fermeture, puis est démonté quand elle se termine.
 */
export function FeuilleBasse({ visible, onClose, children }: Props) {
  const { height: hauteurEcran } = useWindowDimensions();
  const progression = useSharedValue(0);
  const [monte, setMonte] = useState(visible);

  // Monter le Modal dès que la feuille doit s'ouvrir (mise à jour pendant le rendu).
  if (visible && !monte) setMonte(true);

  useEffect(() => {
    if (!monte) return;
    if (!visible) {
      progression.set(
        withTiming(0, FERMETURE, (fini) => {
          if (fini) scheduleOnRN(setMonte, false);
        }),
      );
    } else if (progression.get() > 0) {
      // Réouverture pendant une fermeture : on repart vers le haut.
      progression.set(withTiming(1, OUVERTURE));
    }
  }, [visible, monte, progression]);

  // L'ouverture démarre quand la fenêtre du Modal est réellement affichée,
  // sinon les premières images sont perdues pendant sa création (saccade).
  const demarrerOuverture = () => progression.set(withTiming(1, OUVERTURE));

  const styleVoile = useAnimatedStyle(() => ({ opacity: progression.get() }));
  const styleFeuille = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progression.get()) * hauteurEcran }],
  }));

  return (
    <Modal
      visible={monte}
      transparent
      animationType="none"
      onShow={demarrerOuverture}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.racine}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <Animated.View style={[styles.voile, styleVoile]} />
        </Pressable>
        <Animated.View style={[styles.feuille, styleFeuille]}>
          <View style={styles.poignee} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    justifyContent: "flex-end",
  },
  voile: {
    flex: 1,
    backgroundColor: theme.couleurs.voileModal,
  },
  feuille: {
    backgroundColor: theme.couleurs.surface,
    borderTopLeftRadius: theme.rayons.feuille,
    borderTopRightRadius: theme.rayons.feuille,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    ...theme.ombres.feuille,
  },
  poignee: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: theme.couleurs.bordure,
    alignSelf: "center",
    marginBottom: 16,
  },
});
