import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import type { NiveauScore, ScoreFiabilite } from "@/api/types";
import { AVANCEE_SCORE } from "@/constants/animations";
import { LIB_SCORE_JAUGE } from "@/constants/libelles";
import { theme } from "@/theme";
import { NIVEAUX_SCORE } from "@/utils/niveauxScore";
import { BadgeNiveau } from "./BadgeNiveau";

const TAILLE_ETAPE = 30;

/** Les 4 niveaux et le score à partir duquel on les atteint. */
export function etapesNiveaux(seuils: ScoreFiabilite["seuils"]): { niveau: NiveauScore; seuil: number }[] {
  return [
    { niveau: "a_construire", seuil: 0 },
    { niveau: "correct", seuil: seuils.correct },
    { niveau: "fiable", seuil: seuils.fiable },
    { niveau: "tres_fiable", seuil: seuils.tresFiable },
  ];
}

/** Chemin de 0 à 100 sur fond foncé : la barre avance, les niveaux atteints s'allument. */
export function ParcoursNiveaux({ score, niveau, seuils }: Pick<ScoreFiabilite, "score" | "niveau" | "seuils">) {
  const points = score ?? 0;
  const avancee = useSharedValue(0);
  useEffect(() => {
    avancee.set(withTiming(points, AVANCEE_SCORE));
  }, [avancee, points]);
  const styleAvancee = useAnimatedStyle(() => ({ width: `${avancee.value}%` }));

  return (
    <View style={styles.zone} accessible accessibilityLabel={LIB_SCORE_JAUGE(points)}>
      <View style={styles.rail}>
        <Animated.View style={[styles.avancee, { backgroundColor: NIVEAUX_SCORE[niveau].couleur }, styleAvancee]} />
      </View>
      {etapesNiveaux(seuils).map((e) => (
        <View key={e.niveau} style={[styles.etape, { left: `${e.seuil}%` }]}>
          <BadgeNiveau niveau={e.niveau} taille={TAILLE_ETAPE} eteint={score === null || score < e.seuil} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Marges : les ronds du début et de la fin débordent d'un demi-rond.
  zone: {
    alignSelf: "stretch",
    height: TAILLE_ETAPE,
    marginHorizontal: TAILLE_ETAPE / 2,
    justifyContent: "center",
  },
  rail: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.couleurs.voileSurFonce,
    overflow: "hidden",
  },
  avancee: {
    height: "100%",
    borderRadius: 4,
  },
  etape: {
    position: "absolute",
    top: 0,
    marginLeft: -TAILLE_ETAPE / 2,
  },
});
