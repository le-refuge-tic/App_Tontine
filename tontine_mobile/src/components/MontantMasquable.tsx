import { Text, type TextProps } from "react-native";
import { LIB_SOLDE_MASQUE, LIB_SOLDE_MASQUE_POINTS } from "@/constants/libelles";
import { formaterMontant, suffixeDevise } from "@/utils/formaterMontant";

interface Props extends TextProps {
  montant: number;
  masque: boolean;
}

/**
 * Montant dans la devise du membre. Quand les soldes sont masqués, le montant
 * est remplacé par des points suivis du symbole de la devise.
 * Masqué, le lecteur d'écran annonce « Solde masqué » au lieu des points.
 */
export function MontantMasquable({ montant, masque, ...props }: Props) {
  return (
    <Text {...props} accessibilityLabel={masque ? LIB_SOLDE_MASQUE : undefined}>
      {masque ? `${LIB_SOLDE_MASQUE_POINTS}${suffixeDevise()}` : formaterMontant(montant)}
    </Text>
  );
}
