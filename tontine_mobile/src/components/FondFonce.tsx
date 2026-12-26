import type { ReactNode } from "react";
import { StyleSheet, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { theme } from "@/theme";
import { RefletVerre, type PassageReflet } from "./RefletVerre";

/** Zone foncée (carte de solde, dates d'un cycle) : dégradé très léger, bleu nuit par défaut. */
export function FondFonce({
  children,
  vertical = false,
  reflet,
  degrade = [theme.couleurs.primaire, theme.couleurs.primaireDoux],
  style,
}: {
  children: ReactNode;
  /** Dégradé de haut en bas : le haut reste de la couleur de la zone de l'heure (`fondHaut`). */
  vertical?: boolean;
  /** Reflet de lumière qui traverse la zone, derrière le contenu (bas arrondi de l'accueil). */
  reflet?: PassageReflet;
  /** Début et fin du dégradé (couleurs du thème, assez foncées pour du texte blanc). */
  degrade?: readonly [string, string];
  style?: ViewStyle;
}) {
  return (
    <LinearGradient
      colors={degrade}
      start={{ x: 0, y: 0 }}
      end={{ x: vertical ? 0 : 1, y: 1 }}
      style={[styles.fond, style]}
    >
      {reflet ? <RefletVerre {...reflet} largeur={150} intensite={0.16} rayonBas={theme.rayons.feuille} /> : null}
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fond: {
    borderRadius: theme.rayons.carte,
  },
});
