import { StyleSheet, Text, View } from "react-native";
import type { ReglementGroupe as Reglement } from "@/api/types";
import { LIB_GROUPE_ACCEPTER_ERREUR, LIB_GROUPE_ACCEPTER_REGLES, LIB_GROUPE_REGLEMENT } from "@/constants/libelles";
import { theme } from "@/theme";
import { Carte } from "./Carte";
import { CaseACocher } from "./CaseACocher";

interface Props {
  reglement: Reglement;
  coche: boolean;
  onChange: (coche: boolean) => void;
  enErreur: boolean;
}

/** Règles à lire et à accepter avant de créer ou de rejoindre un groupe. */
export function ReglementGroupe({ reglement, coche, onChange, enErreur }: Props) {
  return (
    <Carte style={styles.carte}>
      <Text style={[theme.typographie.titre3, styles.texte]} accessibilityRole="header">
        {LIB_GROUPE_REGLEMENT}
      </Text>
      {reglement.lignes.map((ligne) => (
        <View key={ligne} style={styles.ligne}>
          <View style={styles.point} />
          <Text style={[theme.typographie.corps2, styles.texteLigne]}>{ligne}</Text>
        </View>
      ))}
      <CaseACocher coche={coche} onChange={onChange} enErreur={enErreur} libelleAccessibilite={LIB_GROUPE_ACCEPTER_REGLES}>
        <Text style={[theme.typographie.corps2Medium, styles.texte]}>{LIB_GROUPE_ACCEPTER_REGLES}</Text>
      </CaseACocher>
      {enErreur && !coche ? (
        <Text style={[theme.typographie.legende, styles.erreur]} accessibilityRole="alert">
          {LIB_GROUPE_ACCEPTER_ERREUR}
        </Text>
      ) : null}
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 12,
  },
  texte: {
    color: theme.couleurs.textePrimaire,
  },
  ligne: {
    flexDirection: "row",
    gap: 10,
  },
  point: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: theme.couleurs.primaire,
  },
  texteLigne: {
    flex: 1,
    color: theme.couleurs.texteSecondaire,
  },
  erreur: {
    color: theme.couleurs.danger,
  },
});
