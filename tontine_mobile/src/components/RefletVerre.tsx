import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { theme } from "@/theme";

/** Passage d'un reflet : l'horloge commune (en ms) et le moment où il traverse la surface. */
export interface PassageReflet {
  horloge: SharedValue<number>;
  debut: number;
  duree: number;
}

interface Props extends PassageReflet {
  /** Largeur de la bande de lumière. */
  largeur: number;
  /** Force de la lumière, de 0 à 1. Rester discret : le texte doit se lire au passage. */
  intensite: number;
  /** Arrondi de la surface, pour que la lumière ne dépasse pas des coins. */
  rayon?: number;
  rayonBas?: number;
}

const ANGLE_DEGRES = 20;
const ANGLE = (ANGLE_DEGRES * Math.PI) / 180;

/**
 * Reflet du soleil sur une vitre : une bande de lumière en biais traverse la
 * surface de gauche à droite. À placer AVANT le contenu, pour passer derrière.
 */
export function RefletVerre({ horloge, debut, duree, largeur, intensite, rayon = 0, rayonBas = rayon }: Props) {
  const [taille, setTaille] = useState({ l: 0, h: 0 });

  // Assez longue pour couvrir toute la hauteur une fois inclinée.
  const longueur = taille.h * 1.1 + largeur;
  // Moitié de la place prise en largeur : la bande part et arrive hors de la surface.
  const demi = (largeur * Math.cos(ANGLE) + longueur * Math.sin(ANGLE)) / 2;

  const anim = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (horloge.value - debut) / duree));
    // Départ et arrivée en douceur, sans rebond.
    const avance = t * t * (3 - 2 * t);
    return {
      opacity: t > 0 && t < 1 ? intensite : 0,
      transform: [{ translateX: -demi + avance * (taille.l + 2 * demi) }, { rotate: `${ANGLE_DEGRES}deg` }],
    };
  });

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        styles.surface,
        {
          borderTopLeftRadius: rayon,
          borderTopRightRadius: rayon,
          borderBottomLeftRadius: rayonBas,
          borderBottomRightRadius: rayonBas,
        },
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setTaille({ l: width, h: height });
      }}
    >
      <Animated.View
        style={[
          styles.bande,
          { width: largeur, height: longueur, left: -largeur / 2, top: (taille.h - longueur) / 2 },
          anim,
        ]}
      >
        {/* Une large lueur, puis un trait fin : c'est ce qui fait penser à du verre. */}
        <LinearGradient
          colors={[
            theme.couleurs.refletNul,
            theme.couleurs.blanc,
            theme.couleurs.refletNul,
            theme.couleurs.refletNul,
            theme.couleurs.refletDoux,
            theme.couleurs.refletNul,
          ]}
          locations={[0, 0.4, 0.72, 0.8, 0.88, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: "hidden",
  },
  bande: {
    position: "absolute",
  },
});
