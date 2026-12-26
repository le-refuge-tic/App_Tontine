import { StyleSheet, Text, View } from "react-native";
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
  calculerDateFinCycle,
  formaterDateCourte,
} from "@/utils/dates";
import { CalendrierChoixJour } from "./CalendrierChoixJour";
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

/**
 * Choix du jour de départ d'un cycle, sur le calendrier : une case par jour
 * possible. Affiche dessous, bien en évidence, les dates du cycle obtenu.
 */
export function SelecteurDateDepart({ auPlusTot, auPlusTard, valeur, onChange }: Props) {
  return (
    <View style={styles.conteneur}>
      <CalendrierChoixJour auPlusTot={auPlusTot} auPlusTard={auPlusTard} valeur={valeur} onChange={onChange} />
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
