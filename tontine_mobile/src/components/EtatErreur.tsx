import { StyleSheet, View, Text } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { theme } from "@/theme";
import { LIB_ERREUR_TITRE, LIB_REESSAYER } from "@/constants/libelles";
import { Bouton } from "./Bouton";
import { Icone } from "./Icone";

interface Props {
  message: string;
  onReessayer: () => void;
  /** Titre au-dessus du message (défaut : « Une erreur est survenue »). */
  titre?: string;
  /** Vrai sur un écran entier d'échec : « Réessayer » y est l'action principale (orange). */
  principal?: boolean;
}

/** Bloc d'erreur : icône dans un rond rouge doux, titre, message, bouton Réessayer. */
export function EtatErreur({ message, onReessayer, titre = LIB_ERREUR_TITRE, principal = false }: Props) {
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.conteneur} accessibilityRole="alert">
      <View style={styles.rond}>
        <Icone nom="alert-circle" taille={30} couleur={theme.couleurs.danger} />
      </View>
      <Text style={[theme.typographie.titre3, styles.titre]}>{titre}</Text>
      <Text style={[theme.typographie.corps2, styles.message]}>{message}</Text>
      <Bouton libelle={LIB_REESSAYER} iconeGauche="refresh" onPress={onReessayer} variante={principal ? "primaire" : "secondaire"} style={styles.bouton} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 8,
  },
  rond: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.couleurs.dangerClair,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
  message: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  bouton: {
    marginTop: 12,
    minWidth: 200,
  },
});
