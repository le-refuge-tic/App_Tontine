import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_AUJOURDHUI, LIB_LEGENDE_A_PAYER, LIB_LEGENDE_PAYE, LIB_LEGENDE_PERDU } from "@/constants/libelles";
import { dateJourLocalISO, jourDuMoisISO, moisCourtISO } from "@/utils/dates";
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
  const avecPerdus = tries.some((j) => j.statut === "perdu");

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
              selectionne={modeSelection && selectionnes.has(jour.id)}
              selectionnable={selectionnable}
              onAppui={() => selectionnable && onToggleJour?.(jour.id)}
            />
          );
        })}
      </View>
      <Legende avecPerdus={avecPerdus} />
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
  selectionne: boolean;
  selectionnable: boolean;
  onAppui: () => void;
}

function Cellule({ jour, taille, mois, estAujourdhui, selectionne, selectionnable, onAppui }: PropsCellule) {
  const c = theme.couleurs;
  let fond: string = "transparent";
  let bordure: string = c.bordure;
  let bordureWidth = 1;
  let texteCouleur: string = c.texteSecondaire;
  let avecCoche = false;
  let avecBarre = false;

  if (selectionne) {
    fond = c.primaireTresClair;
    bordure = c.primaire;
    bordureWidth = 1.5;
    texteCouleur = c.primaireFonce;
    avecCoche = true;
  } else if (jour.statut === "paye" || jour.statut === "rattrape") {
    fond = c.primaire;
    bordure = c.primaire;
    texteCouleur = c.blanc;
    avecCoche = true;
  } else if (jour.statut === "perdu") {
    texteCouleur = c.grisPerdu;
    avecBarre = true;
  } else if (estAujourdhui) {
    bordure = c.primaire;
    bordureWidth = 2;
    texteCouleur = c.primaire;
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
      accessibilityRole={selectionnable ? "checkbox" : undefined}
      accessibilityState={selectionnable ? { checked: selectionne } : undefined}
    >
      <View style={[styles.cellule, { backgroundColor: fond, borderColor: bordure, borderWidth: bordureWidth }]}>
        {avecCoche ? (
          <Icone nom="checkmark" taille={16} couleur={texteCouleur} />
        ) : (
          <Text style={[theme.typographie.corpsMedium, { color: texteCouleur }]}>{jourDuMoisISO(jour.datePrevue)}</Text>
        )}
        {mois ? <Text style={[styles.mois, { color: texteCouleur }]}>{mois}</Text> : null}
        {avecBarre ? <View style={styles.barreCellule} /> : null}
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

function Legende({ avecPerdus }: { avecPerdus: boolean }) {
  const items: { couleur: string; libelle: string; contour?: boolean }[] = [
    { couleur: theme.couleurs.primaire, libelle: LIB_LEGENDE_PAYE },
    { couleur: theme.couleurs.bordure, libelle: LIB_LEGENDE_A_PAYER, contour: true },
    { couleur: theme.couleurs.primaire, libelle: LIB_AUJOURDHUI, contour: true },
  ];
  if (avecPerdus) {
    items.push({ couleur: theme.couleurs.grisPerdu, libelle: LIB_LEGENDE_PERDU });
  }
  return (
    <View style={styles.legende}>
      {items.map((it) => (
        <View key={it.libelle} style={styles.legendeItem}>
          <View
            style={[
              styles.legendePoint,
              {
                backgroundColor: it.contour ? "transparent" : it.couleur,
                borderColor: it.couleur,
                borderWidth: it.contour ? 1.5 : 0,
              },
            ]}
          />
          <Text style={[theme.typographie.legende2, { color: theme.couleurs.texteSecondaire }]}>{it.libelle}</Text>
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
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  mois: {
    ...theme.typographie.badge,
    marginTop: -2,
  },
  barreCellule: {
    position: "absolute",
    left: 6,
    right: 6,
    top: "50%",
    height: 1.5,
    backgroundColor: theme.couleurs.grisPerdu,
    borderRadius: 999,
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: theme.couleurs.or,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 18,
    alignItems: "center",
  },
  badgeTexte: {
    ...theme.typographie.badge,
    color: theme.couleurs.primaireFonce,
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
    width: 10,
    height: 10,
    borderRadius: 3,
  },
});
