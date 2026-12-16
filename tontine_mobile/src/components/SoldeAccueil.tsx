import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { theme } from "@/theme";
import { REFLET_COTISER, REFLET_RETIRER } from "@/constants/animations";
import {
  LIB_AFFICHER_SOLDES,
  LIB_JOUR_SUR,
  LIB_MASQUER_SOLDES,
  LIB_ONGLET_COTISER,
  LIB_ONGLET_RETIRER,
  LIB_PAS_DE_CYCLE,
  LIB_SOLDE_COTISE,
} from "@/constants/libelles";
import { hapticLeger } from "@/utils/haptics";
import { BarreProgression } from "./BarreProgression";
import { Bouton } from "./Bouton";
import { Icone } from "./Icone";
import { MontantMasquable } from "./MontantMasquable";

interface Props {
  soldeCotise: number;
  /** Avancement du cycle ; null = pas de cycle en cours ; undefined = pas encore connu. */
  avancement: { jour: number; total: number } | null | undefined;
  /** Faux s'il n'y a rien à payer (pas de cycle, cycle bouclé) : « Cotiser » n'est alors plus orange. */
  aPayer: boolean;
  /** Vrai = solde remplacé par des points. */
  soldesMasques: boolean;
  onBasculerSoldes: () => void;
  /** Horloge commune des reflets de l'accueil (`useHorlogeReflet`). */
  horlogeReflet: SharedValue<number>;
  onCotiser: () => void;
  onRetirer: () => void;
}

/** Solde, avancement du cycle et deux actions, posés sur la carte bleu nuit de l'accueil. */
export function SoldeAccueil({
  soldeCotise,
  avancement,
  aPayer,
  soldesMasques,
  onBasculerSoldes,
  horlogeReflet,
  onCotiser,
  onRetirer,
}: Props) {
  return (
    <View>
      <Text style={[theme.typographie.corps2Medium, styles.label]} maxFontSizeMultiplier={1.1}>
        {LIB_SOLDE_COTISE}
      </Text>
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
          hitSlop={6}
          style={({ pressed }) => [styles.oeil, pressed && styles.presse]}
          accessibilityRole="button"
          accessibilityLabel={soldesMasques ? LIB_AFFICHER_SOLDES : LIB_MASQUER_SOLDES}
        >
          <Icone
            nom={soldesMasques ? "eye-off-outline" : "eye-outline"}
            taille={22}
            couleur={theme.couleurs.blanc}
          />
        </Pressable>
      </View>

      {avancement !== undefined ? (
        <View style={styles.statut}>
          <Text style={[theme.typographie.corps2Medium, styles.statutTexte]} maxFontSizeMultiplier={1.15}>
            {avancement ? LIB_JOUR_SUR(avancement.jour, avancement.total) : LIB_PAS_DE_CYCLE}
          </Text>
          {avancement ? (
            <BarreProgression
              valeur={avancement.total > 0 ? avancement.jour / avancement.total : 0}
              hauteur={6}
              couleurRemplissage={theme.couleurs.blanc}
              couleurFond={theme.couleurs.voileSurFonce}
            />
          ) : null}
        </View>
      ) : null}

      <View style={styles.boutons}>
        <Bouton
          libelle={LIB_ONGLET_COTISER}
          iconeGauche="add-circle-outline"
          variante={aPayer ? "primaire" : "contourClair"}
          onPress={onCotiser}
          reflet={{ horloge: horlogeReflet, ...REFLET_COTISER }}
          style={styles.bouton}
        />
        <Bouton
          libelle={LIB_ONGLET_RETIRER}
          iconeGauche="arrow-up-circle-outline"
          variante="contourClair"
          onPress={onRetirer}
          reflet={{ horloge: horlogeReflet, ...REFLET_RETIRER }}
          style={styles.bouton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: theme.couleurs.texteSurFonce,
  },
  ligneMontant: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
  },
  montant: {
    color: theme.couleurs.blanc,
    flex: 1,
  },
  oeil: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.couleurs.voileSurFonce,
    alignItems: "center",
    justifyContent: "center",
  },
  presse: {
    opacity: 0.7,
  },
  statut: {
    marginTop: 16,
    gap: 8,
  },
  statutTexte: {
    color: theme.couleurs.texteSurFonceFort,
  },
  boutons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 20,
  },
  bouton: {
    flex: 1,
  },
});
