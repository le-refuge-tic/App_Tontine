import { StyleSheet, Text, View } from "react-native";
import type { NiveauScore } from "@/api/types";
import { LIB_NIVEAUX_SCORE } from "@/constants/libelles";
import { theme } from "@/theme";
import { BadgeNiveau } from "./BadgeNiveau";

/** Titre de fiabilité d'un autre membre (badge et nom du niveau, jamais les points). */
export function NiveauMembre({ niveau }: { niveau: NiveauScore }) {
  // Compte suspendu : on ne le montre pas aux autres.
  if (niveau === "indisponible") return null;
  return (
    <View style={styles.ligne}>
      <BadgeNiveau niveau={niveau} taille={20} />
      <Text style={[theme.typographie.legende, styles.texte]}>{LIB_NIVEAUX_SCORE[niveau]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  texte: {
    color: theme.couleurs.texteSecondaire,
  },
});
