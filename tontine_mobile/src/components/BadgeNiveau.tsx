import { StyleSheet, View } from "react-native";
import type { NiveauScore } from "@/api/types";
import { theme } from "@/theme";
import { NIVEAUX_SCORE } from "@/utils/niveauxScore";
import { Icone } from "./Icone";

/** Rond coloré d'un niveau du score. `eteint` : niveau pas encore atteint, sur fond foncé. */
export function BadgeNiveau({ niveau, taille, eteint = false }: { niveau: NiveauScore; taille: number; eteint?: boolean }) {
  const { icone, couleur } = NIVEAUX_SCORE[niveau];
  return (
    <View
      style={[
        styles.rond,
        { width: taille, height: taille, borderRadius: taille / 2 },
        { backgroundColor: eteint ? theme.couleurs.primaireMoyen : couleur },
      ]}
    >
      <Icone nom={icone} taille={Math.round(taille * 0.52)} couleur={theme.couleurs.primaire} />
    </View>
  );
}

const styles = StyleSheet.create({
  rond: {
    alignItems: "center",
    justifyContent: "center",
  },
});
