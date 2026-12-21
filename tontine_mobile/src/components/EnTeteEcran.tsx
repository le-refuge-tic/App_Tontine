import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { BandeauKyc } from "./BandeauKyc";

interface EnTeteEcranProps {
  titre: string;
  sousTitre?: string;
  /** Élément à droite du titre (ex : bouton « Nouveau projet »). */
  action?: ReactNode;
}

/**
 * En-tête commun des onglets : grand titre, sous-titre facultatif, action à
 * droite, puis le rappel de vérification d'identité tant qu'elle n'est pas faite.
 */
export function EnTeteEcran({ titre, sousTitre, action }: EnTeteEcranProps) {
  return (
    <View style={styles.bloc}>
      <View style={styles.conteneur}>
        <View style={styles.textes}>
          <Text
            style={[theme.typographie.titre, styles.titre]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            accessibilityRole="header"
          >
            {titre}
          </Text>
          {sousTitre ? (
            <Text style={[theme.typographie.corps2, styles.sousTitre]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {sousTitre}
            </Text>
          ) : null}
        </View>
        {action ?? null}
      </View>
      <BandeauKyc />
    </View>
  );
}

const styles = StyleSheet.create({
  bloc: {
    gap: 10,
  },
  conteneur: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  textes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
  },
  sousTitre: {
    color: theme.couleurs.texteSecondaire,
  },
});
