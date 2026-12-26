import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { hapticSelection } from "@/utils/haptics";
import { ajouterJoursISO, ecartJoursISO, formaterDateCourte, jourDuMoisISO } from "@/utils/dates";
import { GrilleCalendrier } from "./GrilleCalendrier";

interface Props {
  /** Premier jour possible (AAAA-MM-JJ). */
  auPlusTot: string;
  /** Dernier jour possible (AAAA-MM-JJ). */
  auPlusTard: string;
  /** Jour choisi (AAAA-MM-JJ). */
  valeur: string;
  onChange: (date: string) => void;
}

/** Choix d'un jour sur le calendrier : une case par jour possible. */
export function CalendrierChoixJour({ auPlusTot, auPlusTard, valeur, onChange }: Props) {
  const nombre = Math.max(0, ecartJoursISO(auPlusTot, auPlusTard)) + 1;
  const dates = Array.from({ length: nombre }, (_, i) => ajouterJoursISO(auPlusTot, i));

  return (
    <GrilleCalendrier
      jours={dates}
      lireDate={(date) => date}
      rendreJour={(date, taille) => {
        const choisi = date === valeur;
        const couleurTexte = choisi ? theme.couleurs.texteSurDecision : theme.couleurs.textePrimaire;
        return (
          <Pressable
            onPress={() => {
              hapticSelection();
              onChange(date);
            }}
            style={{ width: taille, height: taille }}
            accessibilityRole="radio"
            accessibilityState={{ selected: choisi }}
            accessibilityLabel={formaterDateCourte(date)}
          >
            <View style={[styles.cellule, choisi ? styles.celluleChoisie : null]}>
              <Text style={[theme.typographie.corpsMedium, { color: couleurTexte }]}>{jourDuMoisISO(date)}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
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
});
