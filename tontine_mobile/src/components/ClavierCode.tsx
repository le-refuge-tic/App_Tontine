import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { theme } from "@/theme";
import { DUREE_CONSIGNE_CODE, PAUSE_CODE_COMPLET_MS, POINT_CODE } from "@/constants/animations";
import { LIB_EFFACER_CHIFFRE } from "@/constants/libelles";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";

interface Props {
  /** Nombre de chiffres du code. */
  longueur: number;
  /** Appelé après une courte pause, une fois le dernier point rempli. */
  onComplet: (code: string) => void;
  titre?: string;
  sousTitre?: string;
  /** Message d'erreur affiché sous les points. */
  erreur?: string | null;
  /** Changer cette valeur réinitialise la saisie (ex : un compteur). */
  cleReinit?: unknown;
  /** Faux : feuille en train de se fermer, un code en attente n'est pas envoyé. */
  actif?: boolean;
}

const TOUCHES: (string | null)[] = ["1", "2", "3", "4", "5", "6", "7", "8", "9", null, "0", "effacer"];

/** Point du code : se remplit en douceur, sans rebond. */
function PointCode({ plein, enErreur }: { plein: boolean; enErreur: boolean }) {
  const remplissage = useSharedValue(plein ? 1 : 0);
  useEffect(() => {
    remplissage.set(withTiming(plein ? 1 : 0, POINT_CODE));
  }, [plein, remplissage]);
  const style = useAnimatedStyle(() => ({
    opacity: remplissage.get(),
    transform: [{ scale: remplissage.get() }],
  }));
  return (
    <View style={[styles.point, enErreur && styles.pointErreur]}>
      <Animated.View style={[styles.pointPlein, style]} />
    </View>
  );
}

export function ClavierCode({ longueur, onComplet, titre, sousTitre, erreur, cleReinit, actif = true }: Props) {
  const [code, setCode] = useState("");
  const pauseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Écran quitté ou feuille fermée pendant la pause : le code n'est pas envoyé.
  useEffect(
    () => () => {
      if (pauseRef.current) clearTimeout(pauseRef.current);
      pauseRef.current = null;
    },
    [actif],
  );
  // Réinitialise la saisie quand `cleReinit` change (sans effet : ajustement au rendu).
  const [cleVue, setCleVue] = useState(cleReinit);
  if (cleVue !== cleReinit) {
    setCleVue(cleReinit);
    setCode("");
  }

  // Pas de vibration d'erreur ici : l'écran qui fournit `erreur` vibre déjà
  // (useFluxRetrait, ChoixCodeRetrait). Sinon l'erreur vibrait deux fois.

  const taper = (t: string) => {
    if (!actif || code.length >= longueur) return;
    hapticSelection();
    const suivant = code + t;
    setCode(suivant);
    // Envoi une seule fois, au dernier chiffre tapé.
    if (suivant.length === longueur) {
      pauseRef.current = setTimeout(() => {
        pauseRef.current = null;
        onComplet(suivant);
      }, PAUSE_CODE_COMPLET_MS);
    }
  };

  const effacer = () => {
    // Code complet : effaçable pendant la pause seulement, ensuite il est envoyé.
    if (code.length >= longueur) {
      if (!pauseRef.current) return;
      clearTimeout(pauseRef.current);
      pauseRef.current = null;
    }
    setCode((c) => c.slice(0, -1));
  };

  // Points rouges (vides) juste après une erreur. Dès le premier chiffre, ils
  // redeviennent normaux : sinon la nouvelle saisie ne se voit pas.
  const enErreur = !!erreur && code.length === 0;

  return (
    <View style={styles.conteneur}>
      <Animated.View key={titre} entering={FadeIn.duration(DUREE_CONSIGNE_CODE)} style={styles.consigne}>
        {titre ? <Text style={[theme.typographie.titre3, { color: theme.couleurs.textePrimaire, textAlign: "center" }]}>{titre}</Text> : null}
        {sousTitre ? <Text style={[theme.typographie.corps2, styles.sousTitre, { color: theme.couleurs.texteSecondaire }]}>{sousTitre}</Text> : null}
      </Animated.View>

      <View style={styles.points}>
        {Array.from({ length: longueur }).map((_, i) => (
          <PointCode key={i} plein={i < code.length} enErreur={enErreur} />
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
  consigne: {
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
  // Recouvre aussi la bordure du point vide.
  pointPlein: {
    position: "absolute",
    top: -1.5,
    left: -1.5,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: theme.couleurs.primaire,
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
