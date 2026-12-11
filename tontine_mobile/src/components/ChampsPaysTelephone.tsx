import { StyleSheet, View } from "react-native";
import { LIB_ERREUR_LISTE_PAYS, LIB_TELEPHONE } from "@/constants/libelles";
import type { useChoixPays } from "@/hooks/useChoixPays";
import { chiffresLocauxSaisis, exempleTelephone } from "@/utils/telephone";
import { theme } from "@/theme";
import { Champ } from "./Champ";
import { EtatErreur } from "./EtatErreur";
import { SelecteurPays } from "./SelecteurPays";
import { Squelette } from "./Squelette";

interface Props {
  choix: ReturnType<typeof useChoixPays>;
  phone: string;
  onChangePhone: (phone: string) => void;
  erreurPhone: string | null;
}

/**
 * Choix du pays puis saisie du numéro local : l'indicatif, la longueur et
 * l'exemple suivent le pays choisi. Squelettes pendant le chargement de la
 * liste des pays, bouton « Réessayer » si elle n'a pas pu être chargée.
 */
export function ChampsPaysTelephone({ choix, phone, onChangePhone, erreurPhone }: Props) {
  const { listePays, paysChoisi, choisirPays, enErreur, relancer } = choix;

  if (enErreur) {
    return <EtatErreur message={LIB_ERREUR_LISTE_PAYS} onReessayer={relancer} />;
  }

  if (!paysChoisi) {
    return (
      <View style={styles.squelettes}>
        <Squelette height={56} rayon={theme.rayons.champ} />
        <Squelette height={56} rayon={theme.rayons.champ} />
      </View>
    );
  }

  const changerPays = (code: string) => {
    choisirPays(code);
    onChangePhone(""); // La longueur du numéro change avec le pays.
  };

  return (
    <>
      <SelecteurPays listePays={listePays} pays={paysChoisi} onChange={changerPays} />
      <Champ
        label={LIB_TELEPHONE}
        prefixe={`+${paysChoisi.indicatif} `}
        clavier="number-pad"
        // Assez long pour coller un numéro avec l'indicatif (retiré ensuite).
        maxLength={paysChoisi.indicatif.length + paysChoisi.longueurNumero}
        value={phone}
        onChangeText={(t) => onChangePhone(chiffresLocauxSaisis(t, paysChoisi))}
        placeholder={exempleTelephone(paysChoisi)}
        iconeGauche="call-outline"
        erreur={erreurPhone}
      />
    </>
  );
}

const styles = StyleSheet.create({
  squelettes: {
    gap: theme.espacements.interChamp,
  },
});
