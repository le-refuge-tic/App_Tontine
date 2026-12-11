import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { theme } from "@/theme";
import { LIB_FRAIS_TRANSACTION, LIB_RETRAIT_PARTIEL, LIB_TOUT_RETIRER } from "@/constants/libelles";
import { formaterMontant } from "@/utils/formaterMontant";
import { Carte } from "./Carte";
import { ControleSegmente } from "./ControleSegmente";
import { Icone } from "./Icone";

export type ModeRetrait = "partiel" | "tout";

const OPTIONS_MODE = [
  { valeur: "partiel", libelle: LIB_RETRAIT_PARTIEL },
  { valeur: "tout", libelle: LIB_TOUT_RETIRER },
];

/** Carte foncée du solde disponible au retrait (dégradé primaire). */
export function CarteSoldeRetrait({ libelle, montant, detail }: { libelle: string; montant: number; detail?: string }) {
  return (
    <LinearGradient
      colors={[theme.couleurs.primaireFonce, theme.couleurs.primaire]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.carteSolde}
    >
      <Text style={[theme.typographie.corps2, { color: theme.couleurs.texteSurFonce }]}>{libelle}</Text>
      <Text style={[theme.typographie.heroMontant, { color: theme.couleurs.blanc }]} adjustsFontSizeToFit numberOfLines={1}>
        {formaterMontant(montant)}
      </Text>
      {detail ? (
        <View style={styles.detail}>
          <Icone nom="lock-closed" taille={12} couleur={theme.couleurs.or} />
          <Text style={[theme.typographie.legende, { color: theme.couleurs.texteSurFonceFort }]}>{detail}</Text>
        </View>
      ) : null}
    </LinearGradient>
  );
}

/** Choix « Retrait partiel / Tout retirer » (contrôle segmenté animé). */
export function ChoixModeRetrait({ mode, onChange }: { mode: ModeRetrait; onChange: (m: ModeRetrait) => void }) {
  return <ControleSegmente options={OPTIONS_MODE} valeur={mode} onChange={(v) => onChange(v as ModeRetrait)} />;
}

/** Encadré doré d'avertissement (ex : conséquences d'un retrait total). */
export function AvertissementRetrait({ message }: { message: string }) {
  return (
    <View style={styles.avertissement} accessibilityRole="alert">
      <Icone nom="warning-outline" taille={20} couleur={theme.couleurs.or} />
      <Text style={[theme.typographie.corps2, styles.avertissementTexte]}>{message}</Text>
    </View>
  );
}

/** Petite ligne grise sous un bouton de paiement : des frais s'ajoutent. */
export function MentionFrais() {
  return <Text style={[theme.typographie.legende, styles.mentionFrais]}>{LIB_FRAIS_TRANSACTION}</Text>;
}

/** Rappel du moyen de paiement et de la prise en charge des frais. */
export function CarteMoyenPaiement({ titre }: { titre: string }) {
  return (
    <Carte style={styles.paiement}>
      <View style={styles.paiementIcone}>
        <Icone nom="phone-portrait-outline" taille={20} couleur={theme.couleurs.primaire} />
      </View>
      <View style={styles.paiementTextes}>
        <Text style={[theme.typographie.corps2Medium, { color: theme.couleurs.textePrimaire }]}>
          {titre}
        </Text>
        <Text style={[theme.typographie.legende, { color: theme.couleurs.texteSecondaire }]}>{LIB_FRAIS_TRANSACTION}</Text>
      </View>
    </Carte>
  );
}

const styles = StyleSheet.create({
  mentionFrais: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
    marginTop: -8,
  },
  carteSolde: {
    borderRadius: theme.rayons.carte,
    padding: 22,
    gap: 6,
    ...theme.ombres.carteElevee,
  },
  detail: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  avertissement: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: theme.couleurs.orClair,
    borderRadius: 14,
    padding: 14,
  },
  avertissementTexte: {
    color: theme.couleurs.textePrimaire,
    flex: 1,
    minWidth: 0,
  },
  paiement: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  paiementIcone: {
    width: 40,
    height: 40,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  paiementTextes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
