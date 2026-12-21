import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import {
  LIB_KYC_BANDEAU_A_FAIRE,
  LIB_KYC_BANDEAU_A_FAIRE_SANS_CHIFFRE,
  LIB_KYC_BANDEAU_ACTIONS,
  LIB_KYC_BANDEAU_EN_ATTENTE,
  LIB_KYC_BANDEAU_REFUSE,
  LIB_KYC_BANDEAU_TITRES,
} from "@/constants/libelles";
import { useAuth } from "@/hooks/useAuth";
import { useMonKyc } from "@/hooks/useRequetes";
import { theme } from "@/theme";
import { formaterMontant } from "@/utils/formaterMontant";
import { avecHapticLeger } from "@/utils/haptics";
import { Icone } from "./Icone";
import { APPARENCE_STATUT_KYC } from "./PastilleKyc";

/**
 * Rappel de la vérification d'identité, en haut des onglets et sous les
 * boutons de l'accueil, tant qu'elle n'est pas faite (« à faire »,
 * « refusé ») ou pendant la vérification. Une seule ligne, pour prendre peu
 * de place, mais bien visible : fond et bordure de la couleur du statut,
 * titre en gras, action à droite. Sans orange, réservé à l'action principale
 * de l'écran. La phrase d'explication est lue par le lecteur d'écran (et
 * détaillée sur l'écran de vérification). Disparaît une fois l'identité
 * vérifiée. Jamais pour l'administrateur.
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
  const titre = LIB_KYC_BANDEAU_TITRES[statut];
  const action = LIB_KYC_BANDEAU_ACTIONS[statut];
  // « À faire » : couleur d'avertissement (le bleu nuit se confondait avec les cartes).
  const apparence =
    statut === "a_faire"
      ? { couleur: theme.couleurs.avertissement, fond: theme.couleurs.avertissementClair, icone: APPARENCE_STATUT_KYC.a_faire.icone }
      : APPARENCE_STATUT_KYC[statut];

  return (
    <Pressable
      onPress={() => avecHapticLeger(() => router.push("/verifier-identite"))}
      accessibilityRole="button"
      accessibilityLabel={`${titre}. ${texte} ${action}`}
      style={({ pressed }) => [
        styles.bandeau,
        { backgroundColor: apparence.fond, borderColor: apparence.couleur },
        pressed && styles.presse,
        style,
      ]}
    >
      <View style={[styles.rond, { backgroundColor: apparence.couleur }]}>
        <Icone nom={apparence.icone} taille={15} couleur={theme.couleurs.blanc} />
      </View>
      <Text style={[theme.typographie.corps2Medium, styles.titre, { color: apparence.couleur }]} numberOfLines={1}>
        {titre}
      </Text>
      <View style={styles.action}>
        <Text style={[theme.typographie.corps2Medium, { color: apparence.couleur }]}>{action}</Text>
        <Icone nom="chevron-forward" taille={18} couleur={apparence.couleur} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderRadius: theme.rayons.bouton,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presse: {
    opacity: 0.7,
  },
  rond: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  titre: {
    flex: 1,
    fontFamily: theme.typographie.familles.bold,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
});
