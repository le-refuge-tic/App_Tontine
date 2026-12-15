import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { theme } from "@/theme";

interface Props {
  /** Côté du carré à couvrir. */
  taille: number;
  /** Écart entre deux traits. */
  ecart?: number;
}

/** Fines hachures en diagonale sur toute la surface du parent (jour manqué du carnet). */
export function Hachures({ taille, ecart = 7 }: Props) {
  const traits: string[] = [];
  for (let x = -taille + ecart / 2; x < taille; x += ecart) {
    traits.push(`M${x} ${taille}L${x + taille} 0`);
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={taille} height={taille}>
        <Path d={traits.join("")} stroke={theme.couleurs.texteManque} strokeOpacity={0.3} strokeWidth={1.2} />
      </Svg>
    </View>
  );
}
