import { StyleSheet, Text, View } from "react-native";
import { LIB_CHOISIR_MOYEN_RETRAIT, LIB_FRAIS_TRANSACTION, LIB_RECEVOIR_SUR, LIB_RETRAIT_VERS_MOYEN } from "@/constants/libelles";
import type { useMoyenRetrait } from "@/hooks/useMoyensPaiement";
import { theme } from "@/theme";
import { ChoixDansListe } from "./ChoixDansListe";
import { CarteMoyenPaiement } from "./ElementsRetrait";

/**
 * Choix du moyen de paiement qui reçoit l'argent d'un retrait. Avec un seul
 * moyen, il s'affiche sans choix. Sans moyen connu (pays pas encore chargé),
 * on retombe sur la carte « Retrait vers Mobile Money ».
 */
export function SelecteurMoyenPaiement({ choix }: { choix: ReturnType<typeof useMoyenRetrait> }) {
  const { moyens, moyenChoisi, choisir, nomMoyen } = choix;

  if (moyens.length === 0) {
    return <CarteMoyenPaiement titre={LIB_RETRAIT_VERS_MOYEN(nomMoyen)} />;
  }

  return (
    <View>
      <ChoixDansListe
        label={LIB_RECEVOIR_SUR}
        titreFeuille={LIB_CHOISIR_MOYEN_RETRAIT}
        icone="phone-portrait-outline"
        options={moyens.map((m) => ({ valeur: m.id, libelle: m.libelle }))}
        valeur={moyenChoisi?.id ?? null}
        onChange={choisir}
      />
      <Text style={[theme.typographie.legende, styles.mention]}>{LIB_FRAIS_TRANSACTION}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mention: {
    color: theme.couleurs.texteSecondaire,
    marginTop: 6,
  },
});
