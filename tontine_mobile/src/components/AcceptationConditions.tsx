import { StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { theme } from "@/theme";
import type { TypeDocumentLegal } from "@/api/types";
import {
  LIB_CGU_LIEN,
  LIB_CONFIDENTIALITE_LIEN,
  LIB_ERREUR_ACCEPTER_CONDITIONS,
  LIB_ET_LA,
  LIB_J_ACCEPTE,
} from "@/constants/libelles";
import { CaseACocher } from "./CaseACocher";

interface Props {
  coche: boolean;
  onChange: (coche: boolean) => void;
  /** Affiche le message d'erreur sous la case (soumission sans acceptation). */
  enErreur?: boolean;
}

/** Ouvre la lecture d'un texte légal (écran `documents-legaux/[type]`). */
export function ouvrirDocumentLegal(type: TypeDocumentLegal) {
  router.push({ pathname: "/documents-legaux/[type]", params: { type } });
}

/**
 * « J'accepte les Conditions générales d'utilisation et la Politique de
 * confidentialité » : case à cocher, les deux noms sont des liens de lecture.
 */
export function AcceptationConditions({ coche, onChange, enErreur = false }: Props) {
  return (
    <>
      <CaseACocher
        coche={coche}
        onChange={onChange}
        enErreur={enErreur}
        libelleAccessibilite={`${LIB_J_ACCEPTE}${LIB_CGU_LIEN}${LIB_ET_LA}${LIB_CONFIDENTIALITE_LIEN}`}
      >
        <Text style={[theme.typographie.corps2, styles.texte]}>
          {LIB_J_ACCEPTE}
          <Text style={styles.lien} onPress={() => ouvrirDocumentLegal("cgu")} accessibilityRole="link">
            {LIB_CGU_LIEN}
          </Text>
          {LIB_ET_LA}
          <Text style={styles.lien} onPress={() => ouvrirDocumentLegal("confidentialite")} accessibilityRole="link">
            {LIB_CONFIDENTIALITE_LIEN}
          </Text>
          .
        </Text>
      </CaseACocher>
      {enErreur && !coche && (
        <Text style={[theme.typographie.legende, styles.erreur]} accessibilityRole="alert">
          {LIB_ERREUR_ACCEPTER_CONDITIONS}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  texte: {
    color: theme.couleurs.textePrimaire,
  },
  lien: {
    fontFamily: theme.typographie.corps2Medium.fontFamily,
    color: theme.couleurs.primaire,
    textDecorationLine: "underline",
  },
  erreur: {
    color: theme.couleurs.danger,
    marginLeft: 36,
  },
});
