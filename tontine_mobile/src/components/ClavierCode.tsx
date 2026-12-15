import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_EFFACER_CHIFFRE } from "@/constants/libelles";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";

interface Props {
  /** Nombre de chiffres du code. */
  longueur: number;
  onComplet: (code: string) => void;
  titre?: string;
  sousTitre?: string;
  /** Message d'erreur affiché sous les points. */
  erreur?: string | null;
  /** Changer cette valeur réinitialise la saisie (ex : un compteur). */
  cleReinit?: unknown;
}

const TOUCHES: (string | null)[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", null, "0", "effacer"];

export function ClavierCode({ longueur, onComplet, titre, sousTitre, erreur, cleReinit }: Props) {
  const [code, setCode] = useState("");
  // Réinitialise la saisie quand `cleReinit` change (sans effet : ajustement au rendu).
  const [cleVue, setCleVue] = useState(cleReinit);
  if (cleVue !== cleReinit) {
    setCleVue(cleReinit);
    setCode("");
  }

  // Pas de vibration d'erreur ici : l'écran qui fournit `erreur` vibre déjà
  // (useFluxRetrait, ChoixCodeRetrait). Sinon l'erreur vibrait deux fois.

  const taper = (t: string) => {
    if (code.length >= longueur) return;
    hapticSelection();
    const suivant = code + t;
    setCode(suivant);
    // Envoi une seule fois, au dernier chiffre tapé.
    if (suivant.length === longueur) onComplet(suivant);
  };

  const effacer = () => {
    setCode((c) => c.slice(0, -1));
  };

  // Points rouges (vides) juste après une erreur. Dès le premier chiffre, ils
  // redeviennent normaux : sinon la nouvelle saisie ne se voit pas.
  const enErreur = !!erreur && code.length === 0;

  return (
    <View style={styles.conteneur}>
      {titre ? <Text style={[theme.typographie.titre3, { color: theme.couleurs.textePrimaire, textAlign: "center" }]}>{titre}</Text> : null}
      {sousTitre ? <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>{sousTitre}</Text> : null}

      <View style={styles.points}>
        {Array.from({ length: longueur }).map((_, i) => (
          <View key={i} style={[styles.point, enErreur && styles.pointErreur, i < code.length && styles.pointPlein]} />
        ))}
      </View>
      {erreur ? <Text style={[theme.typographie.legende, { color: theme.couleurs.danger, textAlign: "center" }]}>{erreur}</Text> : null}

      <View style={styles.pave}>
        {TOUCHES.map((t, i) =>
          t === null ? (
            <View key={i} style={styles.touche} />
          ) : t === "effacer" ? (
            <Pressable
              key={i}
              onPress={effacer}
              style={({ pressed }) => [styles.touche, pressed && styles.touchePresse]}
              accessibilityRole="button"
              accessibilityLabel={LIB_EFFACER_CHIFFRE}
            >
              <Icone nom="backspace-outline" taille={26} couleur={theme.couleurs.texteSecondaire} />
            </Pressable>
          ) : (
            <Pressable key={i} onPress={() => taper(t)} style={({ pressed }) => [styles.touche, styles.toucheChiffre, pressed && styles.touchePresse]} accessibilityRole="button">
              <Text style={[theme.typographie.montantMoyen, { color: theme.couleurs.textePrimaire }]}>{t}</Text>
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 8,
  },
  sousTitre: {
    textAlign: "center",
    marginBottom: 8,
  },
  points: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginVertical: 14,
  },
  point: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    backgroundColor: "transparent",
  },
  pointPlein: {
    backgroundColor: theme.couleurs.primaire,
    borderColor: theme.couleurs.primaire,
  },
  pointErreur: {
    borderColor: theme.couleurs.danger,
  },
  pave: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 8,
  },
  touche: {
    width: "32%",
    height: 60,
    borderRadius: theme.rayons.bouton,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 4,
  },
  toucheChiffre: {
    backgroundColor: theme.couleurs.primaireTresClair,
  },
  touchePresse: {
    backgroundColor: theme.couleurs.decisionClair,
  },
});
