import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_CYCLE_IRA_DU_AU } from "@/constants/libelles";
import {
  ajouterJoursISO,
  calculerDateFinCycle,
  ecartJoursISO,
  formaterDateCourte,
  jourDuMoisISO,
  moisCourtISO,
} from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";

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
 * possible. Affiche dessous les dates du cycle obtenu.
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
          const couleurTexte = choisi ? theme.couleurs.blanc : theme.couleurs.textePrimaire;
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
      <Text style={[theme.typographie.corps2, styles.resume]}>
        {LIB_CYCLE_IRA_DU_AU(formaterDateCourte(valeur), formaterDateCourte(calculerDateFinCycle(valeur)))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 12,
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
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
    alignItems: "center",
    justifyContent: "center",
  },
  celluleChoisie: {
    backgroundColor: theme.couleurs.primaire,
    borderColor: theme.couleurs.primaire,
  },
  mois: {
    ...theme.typographie.badge,
    marginTop: -2,
  },
  resume: {
    color: theme.couleurs.texteSecondaire,
  },
});
