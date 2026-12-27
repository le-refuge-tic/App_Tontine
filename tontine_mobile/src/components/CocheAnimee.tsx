import Animated, { LayoutAnimationConfig } from "react-native-reanimated";
import { ENTREE_COCHE } from "@/constants/animations";
import { Icone } from "./Icone";

/**
 * Coche qui grandit quand on vient de cocher. Déjà cochée à l'ouverture de
 * l'écran (jours payés du carnet) : affichée tout de suite, sans animation.
 * Ce composant doit donc rester monté : passer `visible`, ne pas l'enlever.
 */
export function CocheAnimee({ visible, couleur, taille = 16 }: { visible: boolean; couleur: string; taille?: number }) {
  return (
    <LayoutAnimationConfig skipEntering>
      {visible ? (
        <Animated.View entering={ENTREE_COCHE}>
          <Icone nom="checkmark" taille={taille} couleur={couleur} />
        </Animated.View>
      ) : null}
    </LayoutAnimationConfig>
  );
}
