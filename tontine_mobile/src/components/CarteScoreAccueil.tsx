import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { ScoreFiabilite } from "@/api/types";
import {
  LIB_NIVEAUX_SCORE,
  LIB_SCORE_JAUGE,
  LIB_SCORE_NIVEAU_MAX,
  LIB_SCORE_NOUVEAU_NIVEAU,
  LIB_SCORE_PROCHAIN_NIVEAU,
  LIB_SCORE_TITRE,
  LIB_SCORE_VISE,
} from "@/constants/libelles";
import { useNouveauNiveau } from "@/hooks/useNouveauNiveau";
import { theme } from "@/theme";
import { BadgeNiveau } from "./BadgeNiveau";
import { BarreProgression } from "./BarreProgression";
import { Carte } from "./Carte";
import { Icone } from "./Icone";

/** Phrase d'encouragement : ce qu'il manque pour le niveau suivant. */
export function phraseProgression({ score, prochainNiveau, scorePossible }: ScoreFiabilite): string {
  if (score === null) return LIB_SCORE_VISE(scorePossible ?? 100);
  return prochainNiveau
    ? LIB_SCORE_PROCHAIN_NIVEAU(prochainNiveau.pointsManquants, LIB_NIVEAUX_SCORE[prochainNiveau.niveau])
    : LIB_SCORE_NIVEAU_MAX;
}

/** Score sur l'accueil : niveau, points, étape suivante. Ouvre « Mon score ». */
export function CarteScoreAccueil({ score }: { score: ScoreFiabilite }) {
  const { nouveau } = useNouveauNiveau(score.niveau);
  if (score.niveau === "indisponible") return null;

  const niveau = LIB_NIVEAUX_SCORE[score.niveau];
  const phrase = nouveau ? LIB_SCORE_NOUVEAU_NIVEAU : phraseProgression(score);
  const points = score.score === null ? "" : `${LIB_SCORE_JAUGE(score.score)}. `;

  return (
    <Carte
      onPress={() => router.push("/mon-score")}
      accessibilityLabel={`${LIB_SCORE_TITRE} : ${niveau}. ${points}${phrase}`}
      style={styles.carte}
    >
      <BadgeNiveau niveau={score.niveau} taille={48} />
      <View style={styles.textes}>
        <View style={styles.ligne}>
          <Text style={[theme.typographie.titre3, styles.textePrimaire, styles.niveau]} numberOfLines={1}>
            {niveau}
          </Text>
          {score.score !== null ? (
            <Text style={[theme.typographie.montantPetit, styles.textePrimaire]}>{score.score}</Text>
          ) : null}
        </View>
        {score.score !== null ? <BarreProgression valeur={score.score / 100} /> : null}
        <Text style={[nouveau ? theme.typographie.badge : theme.typographie.legende, nouveau ? styles.textePrimaire : styles.texteSecondaire]}>
          {phrase}
        </Text>
      </View>
      <Icone nom="chevron-forward" taille={20} />
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  textes: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  niveau: {
    flex: 1,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
});
