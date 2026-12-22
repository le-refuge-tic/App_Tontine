import { Fragment, useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import { LIB_INITIALES_JOURS } from "@/constants/libelles";
import { rangerParSemaine } from "@/utils/calendrier";
import { nomMoisCourt } from "@/utils/dates";

interface Props<T> {
  /** Jours qui se suivent, triés par date. */
  jours: T[];
  /** Date du jour (AAAA-MM-JJ). */
  lireDate: (jour: T) => string;
  /** Dessine la case d'un jour ; `taille` = côté de la case. */
  rendreJour: (jour: T, taille: number) => ReactNode;
  /** N'écrit pas le nom du premier mois (déjà dans un titre au-dessus). */
  sansNomPremierMois?: boolean;
}

const GAP = 8;

/**
 * Calendrier du lundi au dimanche, commun au carnet et au choix du jour de
 * départ. Deux mois sont séparés par une marche : le nouveau mois commence une
 * ligne plus bas, sous le bon jour, avec son nom et un trait au-dessus.
 */
export function GrilleCalendrier<T>({ jours, lireDate, rendreJour, sansNomPremierMois = false }: Props<T>) {
  const [largeur, setLargeur] = useState(0);
  const taille = Math.max(0, Math.floor((largeur - 6 * GAP) / 7));
  const decalage = (colonne: number) => colonne * (taille + GAP);
  const lignes = rangerParSemaine(jours, lireDate);

  return (
    <View onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
      <View style={[styles.grille, { width: 7 * taille + 6 * GAP }, largeur ? null : styles.cache]}>
        <View style={styles.ligne} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {LIB_INITIALES_JOURS.map((initiale, i) => (
            <Text key={i} style={[theme.typographie.legende, styles.initiale, { width: taille }]} maxFontSizeMultiplier={1.2}>
              {initiale}
            </Text>
          ))}
        </View>
        {lignes.map((ligne, i) => (
          <Fragment key={lireDate(ligne.jours[0]!)}>
            {/* Nom déjà écrit à droite de la ligne précédente : pas de ligne en plus. */}
            {ligne.debutMois && lignes[i - 1]?.moisSuivant !== ligne.mois && !(sansNomPremierMois && i === 0) ? (
              <View style={{ marginLeft: decalage(ligne.colonne) }}>
                <NomMois mois={ligne.mois} />
              </View>
            ) : null}
            <View style={[styles.ligne, { paddingLeft: decalage(ligne.colonne) }]}>
              {ligne.jours.map((jour) => (
                <Fragment key={lireDate(jour)}>{rendreJour(jour, taille)}</Fragment>
              ))}
              {ligne.moisSuivant ? (
                <View style={styles.marche}>
                  <NomMois mois={ligne.moisSuivant} />
                </View>
              ) : null}
            </View>
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** Nom du mois, avec le trait qui marque son début. */
function NomMois({ mois }: { mois: string }) {
  return (
    <View style={styles.mois}>
      <Text style={[theme.typographie.titre3, styles.moisTexte]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
        {nomMoisCourt(mois)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grille: {
    gap: GAP,
  },
  cache: {
    opacity: 0,
  },
  ligne: {
    flexDirection: "row",
    gap: GAP,
  },
  initiale: {
    textAlign: "center",
    color: theme.couleurs.texteSecondaire,
  },
  marche: {
    flex: 1,
    justifyContent: "flex-end",
  },
  mois: {
    borderBottomWidth: 1.5,
    borderBottomColor: theme.couleurs.bordureForte,
    paddingBottom: 4,
  },
  moisTexte: {
    color: theme.couleurs.textePrimaire,
  },
});
