import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { NOM_APP } from "@/constants/app";

// TODO(logo) : remplacer le mot-texte par un vrai logo graphique.
/** Logo provisoire ; `surFonce` : nom en blanc, sur un fond bleu nuit. */
export function Logo({ surFonce = false }: { surFonce?: boolean }) {
  return (
    <View style={styles.conteneur}>
      <View style={styles.pastille}>
        <Text style={styles.pastilleTexte}>{NOM_APP[0]}</Text>
      </View>
      <Text style={[theme.typographie.titre, styles.nom, surFonce && styles.nomSurFonce]}>{NOM_APP}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    alignItems: "center",
    gap: 14,
  },
  pastille: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: theme.couleurs.decision,
    alignItems: "center",
    justifyContent: "center",
  },
  pastilleTexte: {
    ...theme.typographie.heroMontant,
    color: theme.couleurs.texteSurDecision,
  },
  nom: {
    color: theme.couleurs.textePrimaire,
  },
  nomSurFonce: {
    color: theme.couleurs.blanc,
  },
});
