import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";

/**
 * Affiche le contenu d'un texte légal reçu du serveur, sans module Markdown :
 * « ## Titre » = intertitre, « - texte » = élément de liste, autres lignes =
 * paragraphes. Les lignes vides séparent les blocs.
 */
export function TexteDocumentLegal({ contenu }: { contenu: string }) {
  const lignes = contenu.split("\n").filter((l) => l.trim().length > 0);
  return (
    <View style={styles.conteneur}>
      {lignes.map((ligne, i) => {
        if (ligne.startsWith("## ")) {
          return (
            <Text key={i} style={[theme.typographie.titre3, styles.intertitre]} accessibilityRole="header">
              {ligne.slice(3)}
            </Text>
          );
        }
        if (ligne.startsWith("- ")) {
          return (
            <View key={i} style={styles.element}>
              <Text style={[theme.typographie.corps2, styles.puce]}>•</Text>
              <Text style={[theme.typographie.corps2, styles.texte, styles.flex]}>{ligne.slice(2)}</Text>
            </View>
          );
        }
        return (
          <Text key={i} style={[theme.typographie.corps2, styles.texte]}>
            {ligne}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 10,
  },
  intertitre: {
    color: theme.couleurs.textePrimaire,
    marginTop: 12,
  },
  element: {
    flexDirection: "row",
    gap: 8,
    paddingLeft: 4,
  },
  puce: {
    color: theme.couleurs.primaire,
  },
  texte: {
    color: theme.couleurs.textePrimaire,
  },
  flex: {
    flex: 1,
  },
});
