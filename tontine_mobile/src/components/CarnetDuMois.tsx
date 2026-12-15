import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_AUJOURDHUI, LIB_LEGENDE_A_PAYER, LIB_LEGENDE_CHOISI, LIB_LEGENDE_MANQUE, LIB_LEGENDE_PAYE } from "@/constants/libelles";
import { dateJourLocalISO, formaterDateCourte, jourDuMoisISO, moisCourtISO } from "@/utils/dates";
import { hapticSelection } from "@/utils/haptics";
import { Icone } from "./Icone";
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

const GAP = 8;

/**
 * Carnet du cycle : une case par jour du cycle, dans l'ordre des dates. Chaque
 * case affiche le jour du mois ; le mois est rappelé sur la première case et
 * au 1er de chaque mois.
 */
export function CarnetDuMois({ jours, modeSelection = false, joursSelectionnes = [], onToggleJour }: Props) {
  const [largeur, setLargeur] = useState(0);
  const aujourdhui = dateJourLocalISO();
  const cellule = Math.max(0, Math.floor((largeur - 6 * GAP) / 7));
  const selectionnes = new Set(joursSelectionnes);
  const tries = [...jours].sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));
  // Jour passé non payé : il reste payable jusqu'à la fin du cycle, mais le
  // manquement doit se voir (demande de Pédro, 15/12/2026).
  const estManque = (j: JourCotisation) =>
    j.statut === "perdu" || (j.statut === "a_payer" && j.datePrevue < aujourdhui);

  return (
    <View onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
      <View style={[styles.grille, largeur ? null : styles.cache]}>
        {tries.map((jour, i) => {
          const selectionnable = modeSelection && jour.statut === "a_payer";
          const nouveauMois = i === 0 || jourDuMoisISO(jour.datePrevue) === 1;
          return (
            <Cellule
              key={jour.id}
              jour={jour}
              taille={cellule}
              mois={nouveauMois ? moisCourtISO(jour.datePrevue) : null}
              estAujourdhui={jour.datePrevue === aujourdhui}
              manque={estManque(jour)}
              modeSelection={modeSelection}
              selectionne={modeSelection && selectionnes.has(jour.id)}
              selectionnable={selectionnable}
              onAppui={() => selectionnable && onToggleJour?.(jour.id)}
            />
          );
        })}
      </View>
      <Legende avecManques={tries.some(estManque)} modeSelection={modeSelection} />
    </View>
  );
}

// ── Cellule ────────────────────────────────────────────────────────────────

interface PropsCellule {
  jour: JourCotisation;
  taille: number;
  /** Mois court affiché sous le numéro (première case, 1er du mois), sinon null. */
  mois: string | null;
  estAujourdhui: boolean;
  /** Jour passé non payé : gris, numéro barré. */
  manque: boolean;
  modeSelection: boolean;
  selectionne: boolean;
  selectionnable: boolean;
  onAppui: () => void;
}

function Cellule({ jour, taille, mois, estAujourdhui, manque, modeSelection, selectionne, selectionnable, onAppui }: PropsCellule) {
  const c = theme.couleurs;
  const paye = jour.statut === "paye" || jour.statut === "rattrape";
  let fond: string = c.surface;
  let bordure: string = c.bordureForte;
  let texteCouleur: string = c.texteSecondaire;
  let etat: string = LIB_LEGENDE_A_PAYER;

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
    texteCouleur = c.texteSurDecision;
    etat = LIB_AUJOURDHUI;
  }

  return (
    <Pressable
      disabled={!selectionnable}
      onPress={() => {
        // Au relâcher, pas au toucher : ne vibre pas quand on fait défiler la page.
        hapticSelection();
        onAppui();
      }}
      style={{ width: taille, height: taille }}
      accessible
      accessibilityLabel={`${formaterDateCourte(jour.datePrevue)}, ${etat}`}
      accessibilityRole={selectionnable ? "checkbox" : undefined}
      accessibilityState={selectionnable ? { checked: selectionne } : undefined}
    >
      <View style={[styles.cellule, { backgroundColor: fond, borderColor: bordure }]}>
        {paye || selectionne ? (
          <Icone nom="checkmark" taille={16} couleur={texteCouleur} />
        ) : (
          <Text style={[theme.typographie.corpsMedium, { color: texteCouleur }, manque && styles.barre]}>
            {jourDuMoisISO(jour.datePrevue)}
          </Text>
        )}
        {mois ? <Text style={[styles.mois, { color: texteCouleur }]}>{mois}</Text> : null}
      </View>
      {jour.coefficient > 1 ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeTexte}>×{jour.coefficient}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// ── Légende ────────────────────────────────────────────────────────────────

function Legende({ avecManques, modeSelection }: { avecManques: boolean; modeSelection: boolean }) {
  const c = theme.couleurs;
  const items: { fond: string; bordure: string; libelle: string }[] = [
    { fond: c.primaire, bordure: c.primaire, libelle: LIB_LEGENDE_PAYE },
    { fond: modeSelection ? c.decisionClair : c.decision, bordure: c.decision, libelle: LIB_AUJOURDHUI },
    { fond: c.surface, bordure: c.bordureForte, libelle: LIB_LEGENDE_A_PAYER },
  ];
  if (avecManques) items.push({ fond: c.manque, bordure: c.manque, libelle: LIB_LEGENDE_MANQUE });
  if (modeSelection) items.push({ fond: c.decision, bordure: c.decision, libelle: LIB_LEGENDE_CHOISI });
  return (
    <View style={styles.legende}>
      {items.map((it) => (
        <View key={it.libelle} style={styles.legendeItem}>
          <View style={[styles.legendePoint, { backgroundColor: it.fond, borderColor: it.bordure }]} />
          <Text style={[theme.typographie.legende, { color: c.texteSecondaire }]}>{it.libelle}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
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
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  mois: {
    ...theme.typographie.badge,
    marginTop: -2,
  },
  barre: {
    textDecorationLine: "line-through",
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
  },
});
