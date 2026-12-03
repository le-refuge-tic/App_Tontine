import { Text, type TextProps } from "react-native";
import { LIB_SOLDE_MASQUE, LIB_SOLDE_MASQUE_POINTS } from "@/constants/libelles";
import { formaterFCFA } from "@/utils/formaterFCFA";

interface Props extends TextProps {
  montant: number;
  masque: boolean;
}

/**
 * Montant en FCFA, remplacé par des points quand les soldes sont masqués.
 * Masqué, le lecteur d'écran annonce « Solde masqué » au lieu des points.
 */
export function MontantMasquable({ montant, masque, ...props }: Props) {
  return (
    <Text {...props} accessibilityLabel={masque ? LIB_SOLDE_MASQUE : undefined}>
      {masque ? LIB_SOLDE_MASQUE_POINTS : formaterFCFA(montant)}
    </Text>
  );
}
