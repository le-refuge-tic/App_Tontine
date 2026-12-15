import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { theme } from "@/theme";
import {
  LIB_CYCLE_31_JOURS,
  LIB_CYCLE_DEBUT,
  LIB_CYCLE_FIN,
  LIB_CYCLE_IRA_DU_AU,
  LIB_TON_CYCLE,
} from "@/constants/libelles";
import {
  ajouterJoursISO,
  calculerDateFinCycle,
  ecartJoursISO,
  formaterDateCourte,
  jourDuMoisISO,
  moisCourtISO,
} from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";

interface Props {
  /** Premier jour possible (AAAA-MM-JJ). */
  auPlusTot: string;
  /** Dernier jour possible (AAAA-MM-JJ). */
  auPlusTard: string;
  /** Jour choisi (AAAA-MM-JJ). */
  valeur: string;
  onChange: (date: string) => void;
}

const GAP = 8;

/**
 * Choix du jour de départ d'un cycle, sur le calendrier : une case par jour
 * possible. Affiche dessous, bien en évidence, les dates du cycle obtenu.
 */
export function SelecteurDateDepart({ auPlusTot, auPlusTard, valeur, onChange }: Props) {
  const [largeur, setLargeur] = useState(0);
  const cellule = Math.max(0, Math.floor((largeur - 6 * GAP) / 7));
  const nombre = Math.max(0, ecartJoursISO(auPlusTot, auPlusTard)) + 1;
  const dates = Array.from({ length: nombre }, (_, i) => ajouterJoursISO(auPlusTot, i));

  return (
    <View style={styles.conteneur}>
      <View onLayout={(e) => setLargeur(e.nativeEvent.layout.width)} style={[styles.grille, largeur ? null : styles.cache]}>
        {dates.map((date, i) => {
          const choisi = date === valeur;
          const avecMois = i === 0 || jourDuMoisISO(date) === 1;
          const couleurTexte = choisi ? theme.couleurs.texteSurDecision : theme.couleurs.textePrimaire;
          return (
            <Pressable
              key={date}
              onPress={() => {
                hapticSelection();
                onChange(date);
              }}
              style={{ width: cellule, height: cellule }}
              accessibilityRole="radio"
              accessibilityState={{ selected: choisi }}
              accessibilityLabel={formaterDateCourte(date)}
            >
              <View style={[styles.cellule, choisi ? styles.celluleChoisie : null]}>
                <Text style={[theme.typographie.corpsMedium, { color: couleurTexte }]}>{jourDuMoisISO(date)}</Text>
                {avecMois ? <Text style={[styles.mois, { color: couleurTexte }]}>{moisCourtISO(date)}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <ResumeCycle debut={formaterDateCourte(valeur)} fin={formaterDateCourte(calculerDateFinCycle(valeur))} />
    </View>
  );
}

/** Encadré foncé : début → fin du cycle. Les dates réapparaissent en fondu quand elles changent. */
function ResumeCycle({ debut, fin }: { debut: string; fin: string }) {
  return (
    <View style={styles.resume} accessible accessibilityLiveRegion="polite" accessibilityLabel={LIB_CYCLE_IRA_DU_AU(debut, fin)}>
      <View style={styles.resumeEntete}>
        <Icone nom="calendar" taille={18} couleur={theme.couleurs.blanc} />
        <Text style={[theme.typographie.titre3, styles.resumeTitre]}>{LIB_TON_CYCLE}</Text>
      </View>
      <Animated.View key={debut} entering={FadeIn.duration(260)} style={styles.resumeDates}>
        <DateResume libelle={LIB_CYCLE_DEBUT} date={debut} />
        <Icone nom="arrow-forward" taille={22} couleur={theme.couleurs.blanc} />
        <DateResume libelle={LIB_CYCLE_FIN} date={fin} />
      </Animated.View>
      <Text style={[theme.typographie.corps2Medium, styles.resumeNote]}>{LIB_CYCLE_31_JOURS}</Text>
    </View>
  );
}

function DateResume({ libelle, date }: { libelle: string; date: string }) {
  return (
    <View style={styles.resumeDate}>
      <Text style={[theme.typographie.legende, styles.resumeNote]}>{libelle}</Text>
      <Text
        style={[theme.typographie.montantMoyen, styles.resumeTitre]}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.15}
      >
        {date}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 16,
  },
  grille: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  cache: {
    opacity: 0,
  },
  cellule: {
    flex: 1,
    borderRadius: theme.rayons.case,
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    alignItems: "center",
    justifyContent: "center",
  },
  celluleChoisie: {
    backgroundColor: theme.couleurs.decision,
    borderColor: theme.couleurs.decision,
  },
  mois: {
    ...theme.typographie.badge,
    marginTop: -2,
  },
  resume: {
    backgroundColor: theme.couleurs.primaire,
    borderRadius: theme.rayons.case,
    padding: 16,
    gap: 12,
  },
  resumeEntete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  resumeTitre: {
    color: theme.couleurs.blanc,
  },
  resumeDates: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  resumeDate: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  resumeNote: {
    color: theme.couleurs.texteSurFonceFort,
  },
});
