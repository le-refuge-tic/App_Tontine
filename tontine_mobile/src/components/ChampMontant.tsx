import { symboleDeviseCourant } from "@/utils/paysCourant";
import { StyleSheet, type ViewStyle } from "react-native";
import { theme } from "@/theme";
import { Champ } from "./Champ";

const SEP_MILLIERS = " ";

/** "15000" → "15 000" (affichage seulement). */
function grouperMilliers(chiffres: string): string {
  return chiffres.replace(/\B(?=(\d{3})+(?!\d))/g, SEP_MILLIERS);
}

interface ChampMontantProps {
  label: string;
  /** Chiffres seuls (ex : "15000"), chaîne vide si rien n'est saisi. */
  valeur: string;
  onChange: (chiffres: string) => void;
  placeholder?: string;
  erreur?: string | null;
  style?: ViewStyle;
}

/**
 * Saisie d'un montant entier dans la devise du membre : clavier numérique, milliers séparés
 * pendant la frappe (« 15 000 F »). La valeur transmise reste les chiffres seuls.
 */
export function ChampMontant({ label, valeur, onChange, placeholder, erreur, style }: ChampMontantProps) {
  return (
    <Champ
      label={label}
      value={grouperMilliers(valeur)}
      onChangeText={(t) => onChange(t.replace(/\D/g, "").replace(/^0+(?=\d)/, ""))}
      clavier="number-pad"
      placeholder={placeholder}
      erreur={erreur}
      suffixe={symboleDeviseCourant()}
      styleTexte={styles.texte}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  texte: {
    fontFamily: theme.typographie.familles.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
  },
});
