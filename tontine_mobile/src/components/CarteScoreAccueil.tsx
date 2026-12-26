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
import { NIVEAUX_SCORE } from "@/utils/niveauxScore";
import { BadgeNiveau } from "./BadgeNiveau";
import { BarreProgression } from "./BarreProgression";
import { Carte } from "./Carte";
import { CielEtoile } from "./CielEtoile";
import { FondFonce } from "./FondFonce";
import { Icone } from "./Icone";

/** Phrase d'encouragement : ce qu'il manque pour le niveau suivant. */
export function phraseProgression({ score, prochainNiveau, scorePossible }: ScoreFiabilite): string {
  if (score === null) return LIB_SCORE_VISE(scorePossible ?? 100);
  return prochainNiveau
    ? LIB_SCORE_PROCHAIN_NIVEAU(prochainNiveau.pointsManquants, LIB_NIVEAUX_SCORE[prochainNiveau.niveau])
    : LIB_SCORE_NIVEAU_MAX;
}

/** Score sur l'accueil : niveau (une couleur de fond chacun), points, étape suivante. Ouvre « Mon score ». */
export function CarteScoreAccueil({ score }: { score: ScoreFiabilite }) {
  const { nouveau } = useNouveauNiveau(score.niveau);
  if (score.niveau === "indisponible") return null;

  const niveau = LIB_NIVEAUX_SCORE[score.niveau];
  const phrase = nouveau ? LIB_SCORE_NOUVEAU_NIVEAU : phraseProgression(score);
  const points = score.score === null ? "" : `${LIB_SCORE_JAUGE(score.score)}. `;

  return (
    <Carte
      sansPadding
      onPress={() => router.push("/mon-score")}
      accessibilityLabel={`${LIB_SCORE_TITRE} : ${niveau}. ${points}${phrase}`}
      style={styles.carte}
    >
      <FondFonce style={styles.fond} degrade={NIVEAUX_SCORE[score.niveau].fond}>
        <CielEtoile />
        <BadgeNiveau niveau={score.niveau} taille={36} />
        <View style={styles.textes}>
          <View style={styles.ligne}>
            <Text style={[theme.typographie.titre3, styles.blanc, styles.niveau]} numberOfLines={1}>
              {niveau}
            </Text>
            {score.score !== null ? (
              <Text style={[theme.typographie.montantPetit, styles.blanc]}>{score.score}</Text>
            ) : null}
          </View>
          {score.score !== null ? (
            <BarreProgression
              valeur={score.score / 100}
              hauteur={4}
              couleurRemplissage={NIVEAUX_SCORE[score.niveau].couleur}
              couleurFond={theme.couleurs.voileSurFonce}
            />
          ) : null}
          {/* Une seule ligne, pour garder la carte peu haute (petit écran : texte un peu réduit). */}
          <Text
            style={[
              nouveau ? theme.typographie.badge : theme.typographie.legende,
              nouveau ? styles.blanc : styles.surFonce,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {phrase}
          </Text>
        </View>
        <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSurFonce} />
      </FondFonce>
    </Carte>
  );
}

const styles = StyleSheet.create({
  // Le fond foncé remplit la carte : pas de bordure claire autour.
  carte: {
    borderWidth: 0,
  },
  fond: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  textes: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  niveau: {
    flex: 1,
  },
  blanc: {
    color: theme.couleurs.blanc,
  },
  surFonce: {
    color: theme.couleurs.texteSurFonceFort,
  },
});
