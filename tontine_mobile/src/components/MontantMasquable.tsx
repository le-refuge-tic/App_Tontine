import { Text, type TextProps } from "react-native";
import { LIB_SOLDE_MASQUE, LIB_SOLDE_MASQUE_DEVISE, LIB_SOLDE_MASQUE_POINTS } from "@/constants/libelles";
import { formaterFCFA } from "@/utils/formaterFCFA";

interface Props extends TextProps {
  montant: number;
  masque: boolean;
}

/**
 * Montant en FCFA. Quand les soldes sont masqués, le montant est remplacé
 * par des points suivis de « FCFA ».
 * Masqué, le lecteur d'écran annonce « Solde masqué » au lieu des points.
 */
export function MontantMasquable({ montant, masque, ...props }: Props) {
  return (
    <Text {...props} accessibilityLabel={masque ? LIB_SOLDE_MASQUE : undefined}>
      {masque ? `${LIB_SOLDE_MASQUE_POINTS}${LIB_SOLDE_MASQUE_DEVISE}` : formaterFCFA(montant)}
    </Text>
  );
}
