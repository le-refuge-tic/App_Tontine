import { useCallback, useRef, type ComponentRef } from "react";
import {
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type View,
} from "react-native";

/** Place gardée sous le champ : laisse voir l'erreur ou les montants proposés. */
const MARGE_SOUS_CHAMP = 80;

/**
 * Fait défiler la page jusqu'au champ en cours de saisie quand la zone visible
 * rétrécit (ouverture du clavier). Ne fait rien si le champ est déjà visible, ou
 * s'il est sur une autre page (les onglets restent montés).
 */
export function useDefilementVersChamp() {
  const defilementRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contenuRef = useRef<ComponentRef<typeof View>>(null);
  const positionRef = useRef(0);
  const hauteurRef = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    positionRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const hauteur = e.nativeEvent.layout.height;
    const retrecit = hauteur < hauteurRef.current;
    hauteurRef.current = hauteur;
    const champ = TextInput.State.currentlyFocusedInput();
    if (!retrecit || !champ || !contenuRef.current) return;
    champ.measureLayout(
      contenuRef.current,
      (_x, y, _largeur, hauteurChamp) => {
        const cible = y + hauteurChamp + MARGE_SOUS_CHAMP - hauteur;
        if (cible > positionRef.current) {
          defilementRef.current?.scrollTo({ y: cible, animated: true });
        }
      },
      // Champ d'une autre page : rien à faire.
      () => {},
    );
  }, []);

  return { ref: defilementRef, innerViewRef: contenuRef, onScroll, onLayout, scrollEventThrottle: 16 };
}
