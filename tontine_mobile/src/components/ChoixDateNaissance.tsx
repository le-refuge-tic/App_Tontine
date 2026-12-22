import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LIB_KYC_CHOISIR_DATE } from "@/constants/libelles";
import { theme } from "@/theme";
import { formaterDateEnParties, type DateEnParties } from "@/utils/kyc";
import { CalendrierDateNaissance } from "./CalendrierDateNaissance";
import { FeuilleBasse } from "./FeuilleBasse";
import { Icone } from "./Icone";

interface Props {
  label: string;
  valeur: DateEnParties;
  onChange: (valeur: DateEnParties) => void;
  /** Année la plus récente proposée (ex. année en cours − âge minimum). */
  anneeMax: number;
  erreur?: string;
}

/**
 * Date de naissance : un champ qui ouvre un calendrier (année, puis mois,
 * puis jour) dans une feuille basse. Les contrôles (date complète, 18 ans)
 * restent faits par le parent à la validation.
 */
export function ChoixDateNaissance({ label, valeur, onChange, anneeMax, erreur }: Props) {
  const [ouvert, setOuvert] = useState(false);
  // Change à chaque ouverture : le calendrier repart de la date choisie.
  const [ouverture, setOuverture] = useState(0);
  const c = theme.couleurs;
  const texte = formaterDateEnParties(valeur);

  const ouvrir = () => {
    setOuverture((n) => n + 1);
    setOuvert(true);
  };

  return (
    <View>
      <Text style={[theme.typographie.corps2Medium, styles.label, { color: c.texteSecondaire }]}>{label}</Text>
      <Pressable
        onPress={ouvrir}
        accessibilityRole="button"
        accessibilityLabel={`${label} : ${texte ?? LIB_KYC_CHOISIR_DATE}`}
        style={({ pressed }) => [styles.conteneur, erreur ? { borderColor: c.danger } : null, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Icone nom="calendar-outline" taille={20} couleur={c.texteSecondaire} style={styles.icone} />
        <Text style={[theme.typographie.corpsMedium, styles.texte, !texte && { color: c.texteSecondaire }]} numberOfLines={1}>
          {texte ?? LIB_KYC_CHOISIR_DATE}
        </Text>
        <Icone nom="chevron-down" taille={18} couleur={c.texteSecondaire} style={styles.chevron} />
      </Pressable>
      {erreur ? <Text style={[theme.typographie.legende, styles.erreur, { color: c.danger }]}>{erreur}</Text> : null}

      <FeuilleBasse visible={ouvert} onClose={() => setOuvert(false)}>
        <CalendrierDateNaissance
          key={ouverture}
          valeur={valeur}
          anneeMax={anneeMax}
          onChoisir={(date) => {
            onChange(date);
            setOuvert(false);
          }}
        />
      </FeuilleBasse>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: 6,
  },
  conteneur: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.couleurs.bordureForte,
    backgroundColor: theme.couleurs.surface,
    borderRadius: theme.rayons.champ,
    paddingHorizontal: 14,
    minHeight: 56,
  },
  icone: {
    marginRight: 10,
  },
  texte: {
    flex: 1,
    color: theme.couleurs.textePrimaire,
  },
  chevron: {
    marginLeft: 8,
  },
  erreur: {
    marginTop: 6,
  },
});
