import { StyleSheet, View } from "react-native";
import { LIB_MAX } from "@/constants/libelles";
import { Bouton } from "./Bouton";

const POURCENTAGES = [0.25, 0.5, 1] as const;

interface PucesMontantProps {
  /** Montant de référence (solde retirable). */
  base: number;
  onChoisir: (montant: number) => void;
}

/** Raccourcis 25 % / 50 % / Max d'un montant de référence (arrondi à l'entier inférieur). */
export function PucesMontant({ base, onChoisir }: PucesMontantProps) {
  return (
    <View style={styles.puces}>
      {POURCENTAGES.map((p) => (
        <Bouton
          key={p}
          libelle={p === 1 ? LIB_MAX : `${p * 100} %`}
          variante="secondaire"
          plein={false}
          desactive={base <= 0}
          onPress={() => onChoisir(Math.floor(base * p))}
          style={styles.puce}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  puces: {
    flexDirection: "row",
    gap: 8,
  },
  puce: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
  },
});
