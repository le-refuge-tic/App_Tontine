import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import type { ErreurKycRequis } from "@/api/types";
import { LIB_KYC_REQUIS_RESTE, LIB_KYC_REQUIS_TITRE, LIB_KYC_TITRE, LIB_KYC_VOIR_DOSSIER } from "@/constants/libelles";
import { theme } from "@/theme";
import { formaterMontant } from "@/utils/formaterMontant";
import { Bouton } from "./Bouton";
import { Icone } from "./Icone";

interface Props {
  detail: ErreurKycRequis;
  /** Message du serveur (« pas encore fait », « pas encore vérifié »…). */
  message: string;
  /** Appelé avant d'ouvrir l'écran KYC (ex. fermer une feuille). */
  avantOuverture?: () => void;
}

/**
 * Retrait au-delà du plafond sans KYC vérifié : explication claire et accès
 * à la vérification. Bouton secondaire : l'orange reste à « Retirer ».
 */
export function EncadreKycRequis({ detail, message, avantOuverture }: Props) {
  const ouvrir = () => {
    avantOuverture?.();
    router.push("/verifier-identite");
  };
  return (
    <View style={styles.encadre} accessibilityRole="alert">
      <View style={styles.tete}>
        <Icone nom="shield-outline" taille={18} couleur={theme.couleurs.avertissement} />
        <Text style={[theme.typographie.corps2Medium, styles.titre]}>{LIB_KYC_REQUIS_TITRE}</Text>
      </View>
      <Text style={[theme.typographie.corps2, styles.texte]}>{message}</Text>
      {detail.dureeJours > 0 ? (
        <Text style={[theme.typographie.corps2, styles.texte]}>
          {LIB_KYC_REQUIS_RESTE(formaterMontant(detail.resteSansKyc), detail.dureeJours)}
        </Text>
      ) : null}
      <Bouton
        libelle={detail.statutKyc === "en_attente" ? LIB_KYC_VOIR_DOSSIER : LIB_KYC_TITRE}
        variante="secondaire"
        iconeGauche="shield-checkmark-outline"
        onPress={ouvrir}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  encadre: {
    gap: 8,
    backgroundColor: theme.couleurs.avertissementClair,
    borderRadius: theme.rayons.bouton,
    padding: 14,
  },
  tete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titre: {
    color: theme.couleurs.avertissement,
    flex: 1,
  },
  texte: {
    color: theme.couleurs.textePrimaire,
  },
});
