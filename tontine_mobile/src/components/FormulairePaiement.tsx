import { StyleSheet, Text, View } from "react-native";
import {
  LIB_CHOISIR_MOYEN_DEPOT,
  LIB_NUMERO_PAIEMENT,
  LIB_NUMERO_PAIEMENT_AIDE,
  LIB_PAYER_AVEC,
} from "@/constants/libelles";
import type { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { theme } from "@/theme";
import { exempleTelephone } from "@/utils/telephone";
import { Carte } from "./Carte";
import { Champ } from "./Champ";
import { ChoixDansListe } from "./ChoixDansListe";

/**
 * Formulaire de paiement d'un dépôt : opérateur et numéro qui paie. Le code
 * Mobile Money n'est jamais demandé ici, il se tape dans la demande reçue sur
 * le téléphone. Rien ne s'affiche tant que le pays du membre n'est pas chargé.
 */
export function FormulairePaiement({ paiement }: { paiement: ReturnType<typeof usePaiementDepot> }) {
  const { pays, moyens, moyenChoisi } = paiement;
  if (!pays || !moyenChoisi) return null;

  return (
    <Carte style={styles.carte}>
      <ChoixDansListe
        label={LIB_PAYER_AVEC}
        titreFeuille={LIB_CHOISIR_MOYEN_DEPOT}
        icone="wallet-outline"
        options={moyens.map((m) => ({ valeur: m.id, libelle: m.libelle }))}
        valeur={moyenChoisi.id}
        onChange={paiement.choisirMoyen}
      />
      <View>
        <Champ
          label={LIB_NUMERO_PAIEMENT}
          prefixe={`+${pays.indicatif} `}
          clavier="number-pad"
          // Assez long pour coller un numéro avec l'indicatif (retiré ensuite).
          maxLength={pays.indicatif.length + pays.longueurNumero}
          value={paiement.telephone}
          onChangeText={paiement.changerTelephone}
          placeholder={exempleTelephone(pays)}
          iconeGauche="call-outline"
          erreur={paiement.erreur}
        />
        <Text style={[theme.typographie.legende, styles.aide]}>{LIB_NUMERO_PAIEMENT_AIDE}</Text>
      </View>
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: theme.espacements.interChamp,
  },
  aide: {
    color: theme.couleurs.texteSecondaire,
    marginTop: 6,
  },
});
