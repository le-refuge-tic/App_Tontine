import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { theme } from "@/theme";
import { PRESSION, RELACHEMENT } from "@/constants/animations";
import {
  LIB_AFFICHER_SOLDES,
  LIB_JOUR_SUR,
  LIB_MASQUER_SOLDES,
  LIB_ONGLET_COTISER,
  LIB_ONGLET_RETIRER,
  LIB_SOLDE_COTISE,
} from "@/constants/libelles";
import { avecHapticLeger, hapticLeger } from "@/utils/haptics";
import { BarreProgression } from "./BarreProgression";
import { Icone, type NomIcone } from "./Icone";
import { MontantMasquable } from "./MontantMasquable";

interface Props {
  soldeCotise: number;
  jourCourant: number;
  totalJours: number;
  /** Vrai = solde remplacé par des points. */
  soldesMasques: boolean;
  onBasculerSoldes: () => void;
  onCotiser: () => void;
  onRetirer: () => void;
  desactiveRetirer?: boolean;
}

export function CarteHero({
  soldeCotise,
  jourCourant,
  totalJours,
  soldesMasques,
  onBasculerSoldes,
  onCotiser,
  onRetirer,
  desactiveRetirer,
}: Props) {
  const progression = totalJours > 0 ? jourCourant / totalJours : 0;

  return (
    <LinearGradient
      colors={[theme.couleurs.primaireFonce, theme.couleurs.primaire]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.carte}
    >
      <Text style={[theme.typographie.corps2Medium, styles.label]} maxFontSizeMultiplier={1.1}>{LIB_SOLDE_COTISE}</Text>
      <View style={styles.ligneMontant}>
        <MontantMasquable
          montant={soldeCotise}
          masque={soldesMasques}
          style={[theme.typographie.heroMontant, styles.montant]}
          adjustsFontSizeToFit
          numberOfLines={1}
          maxFontSizeMultiplier={1.0}
        />
        <Pressable
          onPress={() => {
            hapticLeger();
            onBasculerSoldes();
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={soldesMasques ? LIB_AFFICHER_SOLDES : LIB_MASQUER_SOLDES}
        >
          <Icone
            nom={soldesMasques ? "eye-off-outline" : "eye-outline"}
            taille={24}
            couleur={theme.couleurs.texteSurFonce}
          />
        </Pressable>
      </View>

      <View style={styles.statut}>
        <Text style={[theme.typographie.corps2Medium, styles.statutTexte]} maxFontSizeMultiplier={1.15}>
          {LIB_JOUR_SUR(jourCourant, totalJours)}
        </Text>
        <BarreProgression
          valeur={progression}
          hauteur={6}
          couleurRemplissage={theme.couleurs.or}
          couleurFond={theme.couleurs.voileSurFonce}
        />
      </View>

      <View style={styles.boutons}>
        <BoutonHero libelle={LIB_ONGLET_COTISER} icone="arrow-down-circle-outline" plein onPress={onCotiser} />
        <BoutonHero libelle={LIB_ONGLET_RETIRER} icone="arrow-up-circle-outline" onPress={onRetirer} desactive={desactiveRetirer} />
      </View>
    </LinearGradient>
  );
}

function BoutonHero({
  libelle,
  icone,
  plein = false,
  onPress,
  desactive = false,
}: {
  libelle: string;
  icone: NomIcone;
  plein?: boolean;
  onPress: () => void;
  desactive?: boolean;
}) {
  const echelle = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: echelle.value }] }));

  return (
    <Pressable
      disabled={desactive}
      onPress={() => avecHapticLeger(onPress)}
      onPressIn={() => {
        if (desactive) return;
        echelle.set(withTiming(0.96, PRESSION));
      }}
      onPressOut={() => {
        echelle.set(withTiming(1, RELACHEMENT));
      }}
      style={styles.boutonConteneur}
    >
      <Animated.View
        style={[
          styles.bouton,
          plein ? styles.boutonPlein : styles.boutonContour,
          desactive && styles.boutonInactif,
          anim,
        ]}
      >
        <Icone nom={icone} taille={20} couleur={plein ? theme.couleurs.primaireFonce : theme.couleurs.blanc} />
        <Text style={[theme.typographie.bouton, plein ? styles.boutonPleinTexte : styles.boutonContourTexte]} maxFontSizeMultiplier={1.1}>
          {libelle}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: {
    borderRadius: theme.rayons.carte,
    padding: 24,
    ...theme.ombres.carteElevee,
  },
  label: {
    color: theme.couleurs.texteSurFonce,
  },
  ligneMontant: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 6,
  },
  montant: {
    color: theme.couleurs.blanc,
    flex: 1,
  },
  statut: {
    marginTop: 20,
    gap: 8,
  },
  statutTexte: {
    color: theme.couleurs.texteSurFonceFort,
  },
  boutons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  boutonConteneur: {
    flex: 1,
  },
  bouton: {
    height: 52,
    borderRadius: theme.rayons.bouton,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  boutonPlein: {
    backgroundColor: theme.couleurs.blanc,
  },
  boutonContour: {
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureSurFonce,
  },
  boutonInactif: {
    opacity: 0.45,
  },
  boutonPleinTexte: {
    color: theme.couleurs.primaireFonce,
  },
  boutonContourTexte: {
    color: theme.couleurs.blanc,
  },
});
