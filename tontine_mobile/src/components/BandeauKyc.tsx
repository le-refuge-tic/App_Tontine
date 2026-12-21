import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import {
  LIB_KYC_BANDEAU_A_FAIRE,
  LIB_KYC_BANDEAU_A_FAIRE_SANS_CHIFFRE,
  LIB_KYC_BANDEAU_EN_ATTENTE,
  LIB_KYC_BANDEAU_REFUSE,
} from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import { useMonKyc } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { formaterMontant } from "@/utils/formaterMontant";
import { avecHapticLeger } from "@/utils/haptics";
import { Icone } from "./Icone";
import { APPARENCE_STATUT_KYC } from "./PastilleKyc";

/**
 * Rappel de la vérification d'identité, en haut des onglets, tant qu'elle
 * n'est pas faite (« à faire », « refusé ») ou pendant la vérification.
 * Disparaît une fois l'identité vérifiée. Jamais pour l'administrateur.
 */
export function BandeauKyc({ style }: { style?: ViewStyle }) {
  const { membre } = useAuth();
  const statut = membre?.role === "admin" ? undefined : membre?.kyc?.statut;
  const kycQ = useMonKyc(statut === "a_faire");

  if (!statut || statut === "verifie") return null;

  let texte: string;
  if (statut === "en_attente") texte = LIB_KYC_BANDEAU_EN_ATTENTE;
  else if (statut === "refuse") texte = LIB_KYC_BANDEAU_REFUSE;
  else {
    const plafond = kycQ.data?.plafond.plafond;
    texte = plafond ? LIB_KYC_BANDEAU_A_FAIRE(formaterMontant(plafond)) : LIB_KYC_BANDEAU_A_FAIRE_SANS_CHIFFRE;
  }
  const apparence = APPARENCE_STATUT_KYC[statut];

  return (
    <Pressable
      onPress={() => avecHapticLeger(() => router.push("/verifier-identite"))}
      accessibilityRole="button"
      style={({ pressed }) => [styles.bandeau, pressed && styles.presse, style]}
    >
      <View style={[styles.rond, { backgroundColor: apparence.fond }]}>
        <Icone nom={apparence.icone} taille={18} couleur={apparence.couleur} />
      </View>
      <Text style={[theme.typographie.corps2, styles.texte]}>{texte}</Text>
      <Icone nom="chevron-forward" taille={18} couleur={theme.couleurs.texteInactif} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.couleurs.surface,
    borderWidth: 1,
    borderColor: theme.couleurs.bordure,
    borderRadius: theme.rayons.bouton,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  presse: {
    opacity: 0.7,
  },
  rond: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  texte: {
    flex: 1,
    color: theme.couleurs.textePrimaire,
  },
});
