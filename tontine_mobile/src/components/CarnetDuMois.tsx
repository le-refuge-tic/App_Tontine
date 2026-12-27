import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_AUJOURDHUI, LIB_LEGENDE_A_VENIR, LIB_LEGENDE_CHOISI, LIB_LEGENDE_MANQUE, LIB_LEGENDE_PAYE } from "@/constants/libelles";
import { useAujourdhui } from "@/hooks/useAujourdhui";
import { formaterDateCourte, jourDuMoisISO } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import { CocheAnimee } from "./CocheAnimee";
import { GrilleCalendrier } from "./GrilleCalendrier";
import { Hachures } from "./Hachures";
import type { JourCotisation } from "@/api/types";

interface Props {
  /** Jours du cycle : un cycle peut s'étendre sur deux mois (15/01 → 14/02). */
  jours: JourCotisation[];
  /** Mode paiement : les jours « à payer » (en retard ou à venir) deviennent sélectionnables. */
  modeSelection?: boolean;
  /** Identifiants des jours sélectionnés. */
  joursSelectionnes?: number[];
  onToggleJour?: (jourId: number) => void;
}

/**
 * Carnet du cycle : une case par jour du cycle, rangée sous son jour de la
 * semaine. Chaque case affiche le jour du mois ; le nom du mois est écrit au
 * début de chaque mois (voir `GrilleCalendrier`).
 *
 * Mémorisé, comme ses cases : seule la case touchée est redessinée, à
 * condition que `onToggleJour` ne change pas à chaque rendu (`useCallback`).
 */
export const CarnetDuMois = memo(function CarnetDuMois({ jours, modeSelection = false, joursSelectionnes = [], onToggleJour }: Props) {
  const aujourdhui = useAujourdhui();
  const selectionnes = new Set(joursSelectionnes);
  const tries = [...jours].sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));
  // Jour passé non payé : il reste payable jusqu'à la fin du cycle, mais le
  // manquement doit se voir (demande de Pédro, 15/12/2026).
  const estManque = (j: JourCotisation) =>
    j.statut === "perdu" || (j.statut === "a_payer" && j.datePrevue < aujourdhui);

  return (
    <View>
      <GrilleCalendrier
        jours={tries}
        lireDate={(jour) => jour.datePrevue}
        rendreJour={(jour, taille) => {
          return (
            <Cellule
              jour={jour}
              taille={taille}
              estAujourdhui={jour.datePrevue === aujourdhui}
              manque={estManque(jour)}
              modeSelection={modeSelection}
              selectionne={modeSelection && selectionnes.has(jour.id)}
              selectionnable={modeSelection && jour.statut === "a_payer"}
              onAppui={onToggleJour}
            />
          );
        }}
      />
      <Legende avecManques={tries.some(estManque)} modeSelection={modeSelection} />
    </View>
  );
});

// ── Cellule ────────────────────────────────────────────────────────────────

interface PropsCellule {
  jour: JourCotisation;
  taille: number;
  estAujourdhui: boolean;
  /** Jour passé non payé : gris hachuré. */
  manque: boolean;
  modeSelection: boolean;
  selectionne: boolean;
  selectionnable: boolean;
  onAppui?: (jourId: number) => void;
}

const Cellule = memo(function Cellule({ jour, taille, estAujourdhui, manque, modeSelection, selectionne, selectionnable, onAppui }: PropsCellule) {
  const c = theme.couleurs;
  const paye = jour.statut === "paye" || jour.statut === "rattrape";
  let fond: string = c.surface;
  // Par défaut : jour à venir, volontairement discret (bordure fine, chiffre léger).
  let bordure: string = c.bordure;
  let texteCouleur: string = c.texteInactif;
  const aVenir = !selectionne && !paye && !manque && !estAujourdhui;
  let etat: string = LIB_LEGENDE_A_VENIR;

  if (selectionne) {
    fond = c.decision;
    bordure = c.decision;
    texteCouleur = c.texteSurDecision;
    etat = LIB_LEGENDE_CHOISI;
  } else if (paye) {
    fond = c.primaire;
    bordure = c.primaire;
    texteCouleur = c.blanc;
    etat = LIB_LEGENDE_PAYE;
  } else if (manque) {
    fond = c.manque;
    bordure = c.manque;
    texteCouleur = c.texteManque;
    etat = LIB_LEGENDE_MANQUE;
  } else if (estAujourdhui) {
    // En mode paiement, l'orange plein veut dire « choisi » : aujourd'hui garde un contour.
    fond = modeSelection ? c.decisionClair : c.decision;
    bordure = c.decision;
    texteCouleur = modeSelection ? c.textePrimaire : c.texteSurDecision;
    etat = LIB_AUJOURDHUI;
  }

  return (
    <Pressable
      disabled={!selectionnable}
      onPress={() => {
        // Au relâcher, pas au toucher : ne vibre pas quand on fait défiler la page.
        hapticSelection();
        onAppui?.(jour.id);
      }}
      style={{ width: taille, height: taille }}
      accessible
      accessibilityLabel={`${formaterDateCourte(jour.datePrevue)}, ${etat}`}
      accessibilityRole={selectionnable ? "checkbox" : undefined}
      accessibilityState={selectionnable ? { checked: selectionne } : undefined}
    >
      <View style={[styles.cellule, { backgroundColor: fond, borderColor: bordure }, aVenir && styles.celluleAVenir]}>
        {manque && !selectionne ? <Hachures taille={taille} /> : null}
        <CocheAnimee visible={paye || selectionne} couleur={texteCouleur} />
        {paye || selectionne ? null : (
          <Text style={[aVenir ? theme.typographie.corps : theme.typographie.corpsMedium, { color: texteCouleur }]}>
            {jourDuMoisISO(jour.datePrevue)}
          </Text>
        )}
      </View>
      {jour.coefficient > 1 ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeTexte}>×{jour.coefficient}</Text>
        </View>
      ) : null}
    </Pressable>
  );
});

// ── Légende ────────────────────────────────────────────────────────────────

function Legende({ avecManques, modeSelection }: { avecManques: boolean; modeSelection: boolean }) {
  const c = theme.couleurs;
  const items: { fond: string; bordure: string; libelle: string }[] = [
    { fond: c.primaire, bordure: c.primaire, libelle: LIB_LEGENDE_PAYE },
    { fond: modeSelection ? c.decisionClair : c.decision, bordure: c.decision, libelle: LIB_AUJOURDHUI },
    { fond: c.surface, bordure: c.bordure, libelle: LIB_LEGENDE_A_VENIR },
  ];
  if (avecManques) items.push({ fond: c.manque, bordure: c.manque, libelle: LIB_LEGENDE_MANQUE });
  if (modeSelection) items.push({ fond: c.decision, bordure: c.decision, libelle: LIB_LEGENDE_CHOISI });
  return (
    <View style={styles.legende}>
      {items.map((it) => (
        <View key={it.libelle} style={styles.legendeItem}>
          <View style={[styles.legendePoint, { backgroundColor: it.fond, borderColor: it.bordure }]}>
            {it.libelle === LIB_LEGENDE_MANQUE ? <Hachures taille={14} ecart={4} /> : null}
          </View>
          <Text style={[theme.typographie.legende, { color: c.texteSecondaire }]}>{it.libelle}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cellule: {
    flex: 1,
    borderRadius: theme.rayons.case,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  celluleAVenir: {
    borderWidth: 1,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: theme.couleurs.surface,
    borderWidth: 1,
    borderColor: theme.couleurs.primaire,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  badgeTexte: {
    ...theme.typographie.badge,
    color: theme.couleurs.textePrimaire,
  },
  legende: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 18,
  },
  legendeItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendePoint: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1.5,
    overflow: "hidden",
  },
});
