import { useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { theme } from "@/theme";
import { PRESSION, RELACHEMENT } from "@/constants/animations";
import { avecHapticLeger } from "@/utils/haptics";
import { Icone, type NomIcone } from "./Icone";
import { RefletVerre, type PassageReflet } from "./RefletVerre";

/**
 * - `primaire` : orange, l'action principale de l'écran (une seule par écran) ;
 * - `secondaire` : blanc à bordure ; `fantome` : texte seul ;
 * - `contourClair` : contour blanc, sur un fond bleu nuit.
 */
export type VarianteBouton = "primaire" | "secondaire" | "danger" | "fantome" | "contourClair";

interface Props {
  libelle: string;
  onPress: () => void;
  variante?: VarianteBouton;
  chargement?: boolean;
  desactive?: boolean;
  iconeGauche?: NomIcone;
  iconeDroite?: NomIcone;
  /** Pleine largeur (défaut : vrai sauf pour la variante fantome). */
  plein?: boolean;
  /** Reflet de lumière qui traverse le bouton (accueil seulement). */
  reflet?: PassageReflet;
  style?: ViewStyle;
}

interface Palette {
  fond: ViewStyle;
  texte: string;
  icone: string;
}

export function Bouton({
  libelle,
  onPress,
  variante = "primaire",
  chargement = false,
  desactive = false,
  iconeGauche,
  iconeDroite,
  plein,
  reflet,
  style,
}: Props) {
  const echelle = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: echelle.value }] }));

  const palette = useMemo<Palette>(() => {
    const c = theme.couleurs;
    switch (variante) {
      case "secondaire":
        return { fond: { backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.bordureForte }, texte: c.textePrimaire, icone: c.primaire };
      case "danger":
        return { fond: { backgroundColor: c.dangerClair }, texte: c.danger, icone: c.danger };
      case "fantome":
        return { fond: { backgroundColor: "transparent" }, texte: c.primaire, icone: c.primaire };
      case "contourClair":
        return { fond: { borderWidth: 1.5, borderColor: c.bordureSurFonce }, texte: c.blanc, icone: c.blanc };
      case "primaire":
      default:
        return { fond: { backgroundColor: c.decision }, texte: c.texteSurDecision, icone: c.texteSurDecision };
    }
  }, [variante]);

  const estPlein = plein ?? variante !== "fantome";
  const inactif = desactive || chargement;

  return (
    <Pressable
      disabled={inactif}
      onPress={() => avecHapticLeger(onPress)}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactif }}
      onPressIn={() => {
        if (inactif) return;
        echelle.set(withTiming(0.97, PRESSION));
      }}
      onPressOut={() => {
        echelle.set(withTiming(1, RELACHEMENT));
      }}
      style={style}
    >
      <Animated.View
        style={[
          styles.conteneur,
          estPlein ? styles.plein : styles.compact,
          palette.fond,
          inactif && styles.inactif,
          anim,
        ]}
      >
        {reflet && !inactif ? (
          <RefletVerre
            {...reflet}
            largeur={70}
            intensite={variante === "primaire" ? 0.4 : 0.25}
            rayon={theme.rayons.bouton}
          />
        ) : null}
        {chargement ? (
          <ActivityIndicator color={palette.texte} />
        ) : (
          <View style={styles.contenu}>
            {iconeGauche ? <Icone nom={iconeGauche} taille={20} couleur={palette.icone} style={styles.icone} /> : null}
            <Text
              style={[theme.typographie.bouton, styles.libelle, { color: palette.texte }]}
              maxFontSizeMultiplier={1.15}
            >
              {libelle}
            </Text>
            {iconeDroite ? <Icone nom={iconeDroite} taille={20} couleur={palette.icone} style={styles.icone} /> : null}
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    minHeight: 56,
    borderRadius: theme.rayons.bouton,
    paddingVertical: 14,
    justifyContent: "center",
    // S'étire pour remplir le Pressable parent (qui peut avoir flex:1).
    alignSelf: "stretch",
  },
  /** Bouton pleine largeur : padding généreux, contenu centré. */
  plein: {
    alignItems: "center",
    paddingHorizontal: 20,
  },
  /** Bouton compact (non-plein, puces, rangée) : padding réduit pour égalité de largeur. */
  compact: {
    alignItems: "center",
    paddingHorizontal: 10,
  },
  contenu: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    // Pas de retour à la ligne ici : l'icône se retrouvait seule au-dessus d'un
    // texte long. C'est le texte qui passe sur deux lignes s'il le faut.
    gap: 8,
  },
  libelle: {
    flexShrink: 1,
    textAlign: "center",
  },
  icone: {
    flexShrink: 0,
  },
  inactif: {
    opacity: 0.45,
  },
});
