import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { CIEL_TOUR, ETOILES_FILANTES } from "@/constants/animations";
import { useHorlogeReflet } from "@/hooks/useHorlogeReflet";
import { theme } from "@/theme";
import { Icone } from "./Icone";

/** Pente du vol (radians) : légère descente vers la droite. */
const PENTE = 0.22;
const LONGUEUR_TRAINEE = 44;
/** Discret : le texte de la carte doit rester facile à lire. */
const OPACITE_FILANTE = 0.6;

/** Petites étoiles fixes (position en %), en deux groupes qui scintillent tour à tour. */
const ETOILES_FIXES = [
  [
    { x: 21, y: 14, d: 2 },
    { x: 56, y: 93, d: 2 },
    { x: 66, y: 12, d: 3 },
    { x: 95, y: 74, d: 2 },
  ],
  [
    { x: 4, y: 82, d: 2 },
    { x: 38, y: 9, d: 2 },
    { x: 74, y: 88, d: 2 },
    { x: 90, y: 16, d: 3 },
  ],
];

interface Taille {
  largeur: number;
  hauteur: number;
}

function Filante({ horloge, zone, vol }: { horloge: SharedValue<number>; zone: Taille; vol: (typeof ETOILES_FILANTES)[number] }) {
  const { debut, duree, haut } = vol;
  const anim = useAnimatedStyle(() => {
    const t = (horloge.value - debut) / duree;
    if (t <= 0 || t >= 1) return { opacity: 0 };
    const x = t * (zone.largeur + 2 * LONGUEUR_TRAINEE) - 2 * LONGUEUR_TRAINEE;
    return {
      // Apparaît et disparaît en douceur.
      opacity: OPACITE_FILANTE * Math.min(1, t * 5, (1 - t) * 5),
      transform: [
        { translateX: x },
        { translateY: haut * zone.hauteur + x * Math.tan(PENTE) },
        { rotate: `${PENTE}rad` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.filante, anim]}>
      <LinearGradient
        colors={[theme.couleurs.refletNul, theme.couleurs.blanc]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.trainee}
      />
      <Icone nom="star" taille={vol.taille} couleur={theme.couleurs.blanc} style={styles.tete} />
    </Animated.View>
  );
}

function GroupeFixe({ horloge, etoiles, dephasage }: { horloge: SharedValue<number>; etoiles: (typeof ETOILES_FIXES)[number]; dephasage: number }) {
  // Nombre entier d'oscillations par tour : aucun saut quand le tour recommence.
  const anim = useAnimatedStyle(() => ({
    opacity: 0.45 + 0.3 * Math.sin((horloge.value / CIEL_TOUR) * 6 * Math.PI + dephasage),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, anim]}>
      {etoiles.map(({ x, y, d }) => (
        <View key={x} style={[styles.fixe, { left: `${x}%`, top: `${y}%`, width: d, height: d }]} />
      ))}
    </Animated.View>
  );
}

/**
 * Ciel derrière un contenu, sur fond bleu nuit : étoiles qui scintillent et
 * étoiles filantes. Décor seulement (ni toucher, ni lecteur d'écran). À l'arrêt
 * quand l'écran n'est pas affiché ou si le téléphone réduit les animations.
 */
export function CielEtoile() {
  const horloge = useHorlogeReflet(CIEL_TOUR);
  const [zone, setZone] = useState<Taille>({ largeur: 0, hauteur: 0 });
  return (
    <View
      style={styles.ciel}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout } }) => setZone({ largeur: layout.width, hauteur: layout.height })}
    >
      {ETOILES_FIXES.map((etoiles, i) => (
        <GroupeFixe key={i} horloge={horloge} etoiles={etoiles} dephasage={i * Math.PI} />
      ))}
      {ETOILES_FILANTES.map((vol) => (
        <Filante key={vol.debut} horloge={horloge} zone={zone} vol={vol} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ciel: {
    ...StyleSheet.absoluteFill,
    borderRadius: theme.rayons.carte,
    overflow: "hidden",
  },
  filante: {
    position: "absolute",
    left: 0,
    top: 0,
    flexDirection: "row",
    alignItems: "center",
  },
  trainee: {
    width: LONGUEUR_TRAINEE,
    height: 1.5,
  },
  tete: {
    marginLeft: -3,
  },
  fixe: {
    position: "absolute",
    borderRadius: 2,
    backgroundColor: theme.couleurs.blanc,
  },
});
