import { useEffect } from "react";
import { useIsFocused } from "expo-router";
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { REFLET_TOUR } from "@/constants/animations";

/**
 * Temps écoulé (ms) dans le tour de lumière, commun à toutes les surfaces d'un
 * écran pour qu'elles brillent l'une après l'autre. Arrêté quand l'écran n'est
 * plus affiché, et jamais lancé si le téléphone réduit les animations.
 */
export function useHorlogeReflet(tour: number = REFLET_TOUR): SharedValue<number> {
  const horloge = useSharedValue(0);
  const visible = useIsFocused();
  const reduireAnimations = useReducedMotion();

  useEffect(() => {
    if (!visible || reduireAnimations) return;
    horloge.set(0);
    horloge.set(withRepeat(withTiming(tour, { duration: tour, easing: Easing.linear }), -1, false));
    return () => {
      cancelAnimation(horloge);
      horloge.set(0);
    };
  }, [horloge, visible, reduireAnimations, tour]);

  return horloge;
}
