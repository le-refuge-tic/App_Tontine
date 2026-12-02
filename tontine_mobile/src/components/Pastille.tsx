import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { Icone, type NomIcone } from "./Icone";

interface PastilleProps {
  libelle: string;
  /** Couleur du texte et de l'icône (une couleur hexadécimale du thème). */
  couleur: string;
  /** Fond doux (par défaut : la couleur à ~13 % d'opacité). */
  fond?: string;
  icone?: NomIcone;
}

/** Petite étiquette arrondie (statut, badge « objectif atteint »…). */
export function Pastille({ libelle, couleur, fond, icone }: PastilleProps) {
  return (
    <View style={[styles.pastille, { backgroundColor: fond ?? `${couleur}22` }]}>
      {icone ? <Icone nom={icone} taille={12} couleur={couleur} /> : null}
      <Text style={[theme.typographie.legende, { color: couleur }]} numberOfLines={1}>
        {libelle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pastille: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    borderRadius: theme.rayons.pilule,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
});
