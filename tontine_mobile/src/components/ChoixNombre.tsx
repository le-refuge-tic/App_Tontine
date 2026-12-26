import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { hapticSelection } from "@/utils/haptics";

interface Props {
  label: string;
  options: number[];
  /** Null : rien de choisi. */
  valeur: number | null;
  onChange: (valeur: number) => void;
  aide?: string;
}

/** Choix d'un nombre parmi quelques-uns, en puces (taille du groupe, mains). */
export function ChoixNombre({ label, options, valeur, onChange, aide }: Props) {
  return (
    <View style={styles.conteneur}>
      <Text style={[theme.typographie.corps2Medium, styles.secondaire]}>{label}</Text>
      <View style={styles.puces} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((n) => {
          const choisi = n === valeur;
          return (
            <Pressable
              key={n}
              onPress={() => {
                if (choisi) return;
                hapticSelection();
                onChange(n);
              }}
              style={[styles.puce, choisi && styles.puceChoisie]}
              accessibilityRole="radio"
              accessibilityState={{ selected: choisi }}
              accessibilityLabel={String(n)}
            >
              <Text style={[theme.typographie.corpsMedium, choisi ? styles.texteChoisi : styles.texte]}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
      {aide ? <Text style={[theme.typographie.legende, styles.secondaire]}>{aide}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 8,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  puces: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  puce: {
    minWidth: 52,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: theme.rayons.case,
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    backgroundColor: theme.couleurs.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  puceChoisie: {
    backgroundColor: theme.couleurs.decision,
    borderColor: theme.couleurs.decision,
  },
  texte: {
    color: theme.couleurs.textePrimaire,
  },
  texteChoisi: {
    color: theme.couleurs.texteSurDecision,
  },
});
