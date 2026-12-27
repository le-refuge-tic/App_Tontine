import { StyleSheet, Text } from "react-native";
import { LIB_DONNEES_DU } from "@/constants/libelles";
import { useServeurEnReveil } from "@/hooks/useServeurEnReveil";
import { theme } from "@/theme";
import { formaterDateHeure } from "@/utils/dates";

interface Props {
  requete: { data: unknown; dataUpdatedAt: number; isError: boolean };
}

/** Le serveur ne répond pas (encore) : dit de quand datent les données affichées. */
export function AgeDonnees({ requete }: Props) {
  const enReveil = useServeurEnReveil();
  if (!requete.data || !(enReveil || requete.isError)) return null;
  return (
    <Text style={[theme.typographie.legende, styles.texte]}>
      {LIB_DONNEES_DU(formaterDateHeure(new Date(requete.dataUpdatedAt).toISOString()))}
    </Text>
  );
}

const styles = StyleSheet.create({
  texte: {
    color: theme.couleurs.texteSecondaire,
  },
});
