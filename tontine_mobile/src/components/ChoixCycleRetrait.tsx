import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import {
  LIB_CHOISIR_CYCLE_RETRAIT,
  LIB_CYCLE_DISPONIBLE,
  LIB_CYCLE_DU_AU_COURT,
  LIB_STATUT_CYCLE_BOUCLE,
  LIB_STATUT_CYCLE_EN_COURS,
  LIB_STATUT_CYCLE_TERMINE,
} from "@/constants/libelles";
import type { CycleRetirable } from "@/api/types";
import { formaterDateCourte } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";

/** Statut court d'un cycle : « En cours », « Bouclé » ou « Terminé ». */
function statutCycle(c: CycleRetirable): string {
  if (c.estBoucle) return LIB_STATUT_CYCLE_BOUCLE;
  return c.statut === "en_cours" ? LIB_STATUT_CYCLE_EN_COURS : LIB_STATUT_CYCLE_TERMINE;
}

/**
 * Choix du cycle dont on retire l'argent (décision du 17/12/2026) : un membre
 * peut finir un cycle, en commencer un autre, puis retirer plus tard l'argent
 * du cycle fini. Liste toujours visible, même avec un seul cycle, pour que le
 * membre sache de quel cycle vient l'argent.
 */
export function ChoixCycleRetrait({
  cycles,
  cycleId,
  onChange,
}: {
  cycles: CycleRetirable[];
  cycleId: number | null;
  onChange: (cycleId: number) => void;
}) {
  const c = theme.couleurs;
  return (
    <View style={styles.conteneur} accessibilityRole="radiogroup">
      <Text style={[theme.typographie.corps2Medium, { color: c.texteSecondaire }]}>{LIB_CHOISIR_CYCLE_RETRAIT}</Text>
      {cycles.map((cycle) => {
        const actif = cycle.cycleId === cycleId;
        const periode = LIB_CYCLE_DU_AU_COURT(formaterDateCourte(cycle.dateDebut), formaterDateCourte(cycle.dateFin));
        const disponible = LIB_CYCLE_DISPONIBLE(formaterMontant(cycle.disponible));
        return (
          <Pressable
            key={cycle.cycleId}
            onPress={() => {
              if (actif) return;
              hapticSelection();
              onChange(cycle.cycleId);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: actif }}
            accessibilityLabel={`${periode}, ${statutCycle(cycle)}, ${disponible}`}
            style={({ pressed }) => [
              styles.option,
              actif
                ? { borderColor: c.decision, backgroundColor: c.decisionClair }
                : { borderColor: c.bordureForte, backgroundColor: c.surface },
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.textes}>
              <Text style={[theme.typographie.corpsMedium, { color: c.textePrimaire }]}>{periode}</Text>
              <Text style={[theme.typographie.corps2, { color: c.texteSecondaire }]}>
                {statutCycle(cycle)} · {disponible}
              </Text>
            </View>
            <Icone
              nom={actif ? "radio-button-on" : "radio-button-off"}
              taille={22}
              couleur={actif ? c.decision : c.texteSecondaire}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: {
    gap: 10,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: theme.rayons.carte,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  textes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
