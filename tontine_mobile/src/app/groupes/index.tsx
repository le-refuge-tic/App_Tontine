import { StyleSheet, View } from "react-native";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Ecran } from "@/components/Ecran";
import { ListeGroupes } from "@/components/ListeGroupes";
import { LIB_MES_GROUPES } from "@/constants/libelles";
import { theme } from "@/theme";

/**
 * Mes groupes en page entière : pour un membre sans tontine personnelle, qui
 * n'a pas encore accès aux onglets (ouvert depuis le choix de la mise).
 */
export default function MesGroupes() {
  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_MES_GROUPES} />}>
      <View style={styles.contenu}>
        <ListeGroupes />
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interCarte,
  },
});
