import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import type { GroupeAFaire } from "@/api/types";
import {
  LIB_GROUPE_ACCUEIL_A_RETIRER,
  LIB_GROUPE_ACCUEIL_A_RETIRER_MASQUE,
  LIB_GROUPE_ACCUEIL_EN_COURS,
  LIB_GROUPE_ACCUEIL_RETARD,
  LIB_GROUPE_ACCUEIL_TOUR,
} from "@/constants/libelles";
import { usePrechargerGroupe } from "@/hooks/useGroupes";
import { theme } from "@/theme";
import { formaterDateCourte } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { Carte } from "./Carte";
import { Icone } from "./Icone";

/** Accueil : ce qu'un groupe attend de moi (retard, tour proche, argent à retirer). Ouvre le groupe. */
export function CarteGroupeAFaire({ groupe: g, masque }: { groupe: GroupeAFaire; masque: boolean }) {
  const precharger = usePrechargerGroupe();
  const lignes: { texte: string; couleur: string }[] = [];
  if (g.mesRetards > 0) {
    lignes.push({ texte: LIB_GROUPE_ACCUEIL_RETARD(formaterMontant(g.mesRetards)), couleur: theme.couleurs.danger });
  }
  if (g.prochain) {
    const { numero, date, reste, enAttente } = g.prochain;
    lignes.push({
      texte: enAttente
        ? LIB_GROUPE_ACCUEIL_EN_COURS(numero)
        : LIB_GROUPE_ACCUEIL_TOUR(formaterDateCourte(date), formaterMontant(reste)),
      couleur: theme.couleurs.textePrimaire,
    });
  }
  if (g.disponible > 0) {
    lignes.push({
      texte: masque ? LIB_GROUPE_ACCUEIL_A_RETIRER_MASQUE : LIB_GROUPE_ACCUEIL_A_RETIRER(formaterMontant(g.disponible)),
      couleur: theme.couleurs.succes,
    });
  }

  return (
    <Carte
      onPress={() => router.push(`/groupes/${g.groupeId}`)}
      surAppui={() => precharger(g.groupeId)}
      accessibilityLabel={`${g.nom}. ${lignes.map((l) => l.texte).join(". ")}`}
      style={styles.carte}
    >
      <View style={styles.icone}>
        <Icone nom="people-outline" taille={22} couleur={theme.couleurs.primaire} />
      </View>
      <View style={styles.textes}>
        <Text style={[theme.typographie.corps2, styles.nom]} numberOfLines={1}>
          {g.nom}
        </Text>
        {lignes.map((l) => (
          <Text key={l.texte} style={[theme.typographie.corps2Medium, { color: l.couleur }]}>
            {l.texte}
          </Text>
        ))}
      </View>
      <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteSecondaire} />
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icone: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.couleurs.primaireTresClair,
  },
  textes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  nom: {
    color: theme.couleurs.texteSecondaire,
  },
});
