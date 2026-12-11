import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import type { UseQueryResult } from "@tanstack/react-query";
import { Carte } from "@/components/Carte";
import { EtatErreur } from "@/components/EtatErreur";
import { EtatVide } from "@/components/EtatVide";
import { Icone } from "@/components/Icone";
import { SqueletteLignesCochables } from "@/components/SquelettesContenu";
import { theme } from "@/theme";
import {
  LIB_AUCUN_JOUR_A_RATTRAPER,
  LIB_A_JOUR_COTISATIONS,
  LIB_ERREUR_JOURS_RATTRAPABLES,
  LIB_JOURS_A_RATTRAPER,
  LIB_JOUR_DATE,
  LIB_PERDU_RATTRAPABLE,
  LIB_RATTRAPER_SELECTION,
} from "@/constants/libelles";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterDateCourte } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import type { JourRattrapable } from "@/api/types";

interface Props {
  query: UseQueryResult<JourRattrapable[]>;
  joursSelectionnes: number[];
  onToggleJour: (id: number) => void;
}

/** Jours perdus des cycles précédents, sélectionnables pour un rattrapage. */
export function SectionJoursRattrapables({ query, joursSelectionnes, onToggleJour }: Props) {
  if (query.isPending) {
    return (
      <SqueletteLignesCochables />
    );
  }
  if (query.isError) {
    return (
      <Carte>
        <EtatErreur message={LIB_ERREUR_JOURS_RATTRAPABLES} onReessayer={() => query.refetch()} />
      </Carte>
    );
  }

  const jours = query.data ?? [];

  return (
    <Animated.View entering={FadeIn.duration(300)}>
      <Carte style={styles.section}>
        <View style={styles.entete}>
          <View style={styles.enteteIcone}>
            <Icone nom="refresh" taille={18} couleur={theme.couleurs.or} />
          </View>
          <Text style={[theme.typographie.titre3, styles.textePrimaire]} accessibilityRole="header">
            {LIB_JOURS_A_RATTRAPER}
          </Text>
        </View>

        {jours.length === 0 ? (
          <EtatVide icone="checkmark-circle-outline" titre={LIB_AUCUN_JOUR_A_RATTRAPER} message={LIB_A_JOUR_COTISATIONS} />
        ) : (
          <>
            <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_RATTRAPER_SELECTION}</Text>
            {jours.map((j) => (
              <LigneJour
                key={j.id}
                jour={j}
                selectionne={joursSelectionnes.includes(j.id)}
                onToggle={() => onToggleJour(j.id)}
              />
            ))}
          </>
        )}
      </Carte>
    </Animated.View>
  );
}

function LigneJour({ jour, selectionne, onToggle }: { jour: JourRattrapable; selectionne: boolean; onToggle: () => void }) {
  const libelle = LIB_JOUR_DATE(jour.numeroJour, formaterDateCourte(jour.datePrevue));
  return (
    <Pressable
      onPress={() => {
        hapticSelection();
        onToggle();
      }}
      style={({ pressed }) => [styles.ligne, selectionne && styles.ligneSelectionnee, pressed && styles.presse]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selectionne }}
      accessibilityLabel={`${libelle}, ${formaterMontant(jour.montantDu)}`}
    >
      <View style={[styles.case, selectionne && styles.caseActive]}>
        {selectionne ? <Icone nom="checkmark" taille={14} couleur={theme.couleurs.blanc} /> : null}
      </View>
      <View style={styles.ligneTexte}>
        <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{libelle}</Text>
        <Text style={[theme.typographie.legende, { color: theme.couleurs.grisPerdu }]}>{LIB_PERDU_RATTRAPABLE}</Text>
      </View>
      <Text style={[theme.typographie.montantPetit, styles.textePrimaire]}>{formaterMontant(jour.montantDu)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  entete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  enteteIcone: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: theme.couleurs.orClair,
    alignItems: "center",
    justifyContent: "center",
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  ligne: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
  },
  ligneSelectionnee: {
    backgroundColor: theme.couleurs.primaireTresClair,
    borderColor: theme.couleurs.primaire,
  },
  presse: {
    opacity: 0.8,
  },
  case: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.couleurs.grisPerdu,
    alignItems: "center",
    justifyContent: "center",
  },
  caseActive: {
    backgroundColor: theme.couleurs.primaire,
    borderColor: theme.couleurs.primaire,
  },
  ligneTexte: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
