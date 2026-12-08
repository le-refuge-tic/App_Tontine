/**
 * Présentation de l'application (premier lancement uniquement).
 *
 * 4 pages à faire défiler horizontalement. « Passer » ou « Commencer »
 * enregistrent que la présentation a été vue ; le portail de navigation
 * (_layout.tsx) redirige alors vers la bienvenue ou l'accueil.
 */
import { useRef, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { Bouton } from "@/components/Bouton";
import { Icone, type NomIcone } from "@/components/Icone";
import { theme } from "@/theme";
import {
  LIB_COMMENCER,
  LIB_ETAPE_PRESENTATION,
  LIB_PASSER,
  LIB_PRESENTATION_1_TEXTE,
  LIB_PRESENTATION_1_TITRE,
  LIB_PRESENTATION_2_TEXTE,
  LIB_PRESENTATION_2_TITRE,
  LIB_PRESENTATION_3_TEXTE,
  LIB_PRESENTATION_3_TITRE,
  LIB_PRESENTATION_4_TEXTE,
  LIB_PRESENTATION_4_TITRE,
  LIB_SUIVANT,
} from "@/constants/libelles";
import { marquerPresentationVue } from "@/utils/presentation";
import { hapticSelection, hapticSucces } from "@/utils/haptics";

interface PagePresentation {
  cle: string;
  icone: NomIcone;
  titre: string;
  texte: string;
  /** Couleur du grand cercle et de la pastille centrale (thème uniquement). */
  couleurFond: string;
  couleurPastille: string;
}

const PAGES: PagePresentation[] = [
  {
    cle: "bienvenue",
    icone: "wallet-outline",
    titre: LIB_PRESENTATION_1_TITRE,
    texte: LIB_PRESENTATION_1_TEXTE,
    couleurFond: theme.couleurs.primaireTresClair,
    couleurPastille: theme.couleurs.primaire,
  },
  {
    cle: "cotisation",
    icone: "calendar-outline",
    titre: LIB_PRESENTATION_2_TITRE,
    texte: LIB_PRESENTATION_2_TEXTE,
    couleurFond: theme.couleurs.orClair,
    couleurPastille: theme.couleurs.or,
  },
  {
    cle: "projets",
    icone: "flag-outline",
    titre: LIB_PRESENTATION_3_TITRE,
    texte: LIB_PRESENTATION_3_TEXTE,
    couleurFond: theme.couleurs.primaireTresClair,
    couleurPastille: theme.couleurs.primaireFonce,
  },
  {
    cle: "securite",
    icone: "shield-checkmark-outline",
    titre: LIB_PRESENTATION_4_TITRE,
    texte: LIB_PRESENTATION_4_TEXTE,
    couleurFond: theme.couleurs.orClair,
    couleurPastille: theme.couleurs.primaire,
  },
];

const TAILLE_CERCLE = 220;
const TAILLE_PASTILLE = 120;

export default function Presentation() {
  const { width: largeur } = useWindowDimensions();
  const listeRef = useRef<FlatList<PagePresentation>>(null);
  const defilementX = useSharedValue(0);
  const [indexActif, setIndexActif] = useState(0);

  const estDernierePage = indexActif === PAGES.length - 1;

  const surDefilement = useAnimatedScrollHandler((evenement) => {
    defilementX.value = evenement.contentOffset.x;
  });

  const surFinDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / largeur);
    if (index !== indexActif) {
      setIndexActif(index);
      hapticSelection();
    }
  };

  const terminer = () => {
    hapticSucces();
    void marquerPresentationVue();
  };

  const allerSuivante = () => {
    if (estDernierePage) {
      terminer();
      return;
    }
    hapticSelection();
    const suivante = indexActif + 1;
    listeRef.current?.scrollToOffset({ offset: suivante * largeur, animated: true });
    setIndexActif(suivante);
  };

  return (
    <SafeAreaView style={styles.racine} edges={["top", "bottom"]}>
      <View style={styles.entete}>
        {estDernierePage ? (
          <View style={styles.espacePasser} />
        ) : (
          <Bouton libelle={LIB_PASSER} variante="fantome" plein={false} onPress={terminer} />
        )}
      </View>

      <Animated.FlatList
        ref={listeRef}
        data={PAGES}
        keyExtractor={(page) => page.cle}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={surDefilement}
        scrollEventThrottle={16}
        onMomentumScrollEnd={surFinDefilement}
        renderItem={({ item, index }) => (
          <Page page={item} index={index} largeur={largeur} defilementX={defilementX} />
        )}
      />

      <View style={styles.bas}>
        <View
          style={styles.points}
          accessible
          accessibilityLabel={LIB_ETAPE_PRESENTATION(indexActif + 1, PAGES.length)}
        >
          {PAGES.map((page, index) => (
            <Point key={page.cle} index={index} largeur={largeur} defilementX={defilementX} />
          ))}
        </View>

        <Bouton
          libelle={estDernierePage ? LIB_COMMENCER : LIB_SUIVANT}
          iconeDroite={estDernierePage ? "checkmark-outline" : "arrow-forward-outline"}
          onPress={allerSuivante}
        />
      </View>
    </SafeAreaView>
  );
}

interface PropsAnimees {
  index: number;
  largeur: number;
  defilementX: SharedValue<number>;
}

/** Une page : illustration (cercles + icône) puis titre et texte. */
function Page({ page, index, largeur, defilementX }: PropsAnimees & { page: PagePresentation }) {
  const plage = [(index - 1) * largeur, index * largeur, (index + 1) * largeur];

  // L'illustration grossit et apparaît quand la page arrive au centre.
  const styleIllustration = useAnimatedStyle(() => ({
    opacity: interpolate(defilementX.value, plage, [0, 1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(defilementX.value, plage, [0.6, 1, 0.6], Extrapolation.CLAMP) }],
  }));

  // Le texte glisse légèrement plus vite que la page (effet de profondeur).
  const styleTexte = useAnimatedStyle(() => ({
    opacity: interpolate(defilementX.value, plage, [0, 1, 0], Extrapolation.CLAMP),
    transform: [
      { translateX: interpolate(defilementX.value, plage, [largeur * 0.3, 0, -largeur * 0.3], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <View style={[styles.page, { width: largeur }]}>
      <Animated.View style={[styles.illustration, styleIllustration]}>
        <View style={[styles.cercle, { backgroundColor: page.couleurFond }]}>
          <View style={[styles.pastille, { backgroundColor: page.couleurPastille }]}>
            <Icone nom={page.icone} taille={56} couleur={theme.couleurs.blanc} />
          </View>
        </View>
      </Animated.View>

      <Animated.View style={[styles.textes, styleTexte]}>
        <Text style={[theme.typographie.titre, styles.titre]} accessibilityRole="header">
          {page.titre}
        </Text>
        <Text style={[theme.typographie.corps, styles.texte]}>{page.texte}</Text>
      </Animated.View>
    </View>
  );
}

/** Point indicateur : s'allonge et se colore quand sa page est affichée. */
function Point({ index, largeur, defilementX }: PropsAnimees) {
  const plage = [(index - 1) * largeur, index * largeur, (index + 1) * largeur];

  const style = useAnimatedStyle(() => ({
    width: interpolate(defilementX.value, plage, [8, 24, 8], Extrapolation.CLAMP),
    opacity: interpolate(defilementX.value, plage, [0.35, 1, 0.35], Extrapolation.CLAMP),
  }));

  return <Animated.View style={[styles.point, style]} />;
}

const styles = StyleSheet.create({
  racine: {
    flex: 1,
    backgroundColor: theme.couleurs.fond,
  },
  entete: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: theme.espacements.e12,
    minHeight: 48,
  },
  espacePasser: {
    height: 48,
  },
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.espacements.e32,
    gap: theme.espacements.e40,
  },
  illustration: {
    alignItems: "center",
    justifyContent: "center",
  },
  cercle: {
    width: TAILLE_CERCLE,
    height: TAILLE_CERCLE,
    borderRadius: TAILLE_CERCLE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  pastille: {
    width: TAILLE_PASTILLE,
    height: TAILLE_PASTILLE,
    borderRadius: TAILLE_PASTILLE / 2,
    alignItems: "center",
    justifyContent: "center",
    ...theme.ombres.carte,
  },
  textes: {
    alignItems: "center",
    gap: theme.espacements.e12,
  },
  titre: {
    color: theme.couleurs.primaireFonce,
    textAlign: "center",
  },
  texte: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  bas: {
    paddingHorizontal: theme.espacements.contenu,
    paddingBottom: theme.espacements.e16,
    gap: theme.espacements.e24,
  },
  points: {
    flexDirection: "row",
    justifyContent: "center",
    gap: theme.espacements.e8,
  },
  point: {
    height: 8,
    borderRadius: theme.rayons.pilule,
    backgroundColor: theme.couleurs.primaire,
  },
});
