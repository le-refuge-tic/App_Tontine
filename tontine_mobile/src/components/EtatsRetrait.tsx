import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { APPARITION_SUCCES } from "@/components/EtatsPaiement";
import { Ecran } from "@/components/Ecran";
import { Bouton } from "@/components/Bouton";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone } from "@/components/Icone";
import { theme } from "@/theme";
import {
  LIB_FERMER,
  LIB_MOBILE_MONEY,
  LIB_RETOUR,
  LIB_RETRAIT_ECHEC,
  LIB_RETRAIT_ECHEC_DEFAUT,
  LIB_RETRAIT_EN_COURS,
  LIB_RETRAIT_EN_COURS_MSG,
  LIB_RETRAIT_INITIE,
  LIB_RETRAIT_INITIE_MSG,
  LIB_RETRAIT_TIMEOUT,
  LIB_RETRAIT_TIMEOUT_MSG,
} from "@/constants/libelles";
import { formaterMontant } from "@/utils/formaterMontant";
import type { Transaction } from "@/api/types";
import type { EtatRetrait } from "@/hooks/useFluxRetrait";

interface EtatsRetraitProps {
  etat: EtatRetrait;
  transaction: Transaction | null;
  /** Bouton des écrans succès et délai dépassé. */
  onFermer: () => void;
  /** Bouton « Réessayer » de l'écran d'échec. */
  onReessayer: () => void;
  libelleFermer?: string;
  /** Raison de l'échec renvoyée par le serveur (prioritaire sur le message générique). */
  messageEchec?: string | null;
  /** Moyen de paiement qui reçoit l'argent (ex : « Moov Money »). */
  nomMoyen?: string;
}

/**
 * Écrans de fin de flux d'un retrait (attente, succès, délai dépassé, échec).
 * Renvoie null à l'état « formulaire » : l'écran appelant affiche alors son formulaire.
 */
export function EtatsRetrait({
  etat,
  transaction,
  onFermer,
  onReessayer,
  libelleFermer,
  messageEchec,
  nomMoyen = LIB_MOBILE_MONEY,
}: EtatsRetraitProps) {
  if (etat === "attente") {
    return (
      <EcranCentre>
        <View style={styles.ronde}>
          <Icone nom="time-outline" taille={36} couleur={theme.couleurs.primaire} />
        </View>
        <Text style={[theme.typographie.titre2, styles.titre]}>{LIB_RETRAIT_EN_COURS}</Text>
        <Text style={[theme.typographie.corps2, styles.message]}>{LIB_RETRAIT_EN_COURS_MSG(nomMoyen)}</Text>
      </EcranCentre>
    );
  }

  if (etat === "succes" && transaction) {
    return (
      <EcranCentre>
        <Animated.View entering={APPARITION_SUCCES} style={[styles.ronde, styles.rondeSucces]}>
          <Icone nom="checkmark" taille={40} couleur={theme.couleurs.blanc} />
        </Animated.View>
        <Text style={[theme.typographie.titre2, styles.titre]}>{LIB_RETRAIT_INITIE}</Text>
        <Text style={[theme.typographie.montantGrand, { color: theme.couleurs.primaire }]}>
          {formaterMontant(transaction.montant)}
        </Text>
        <Text style={[theme.typographie.corps2, styles.message]}>{LIB_RETRAIT_INITIE_MSG(nomMoyen)}</Text>
        <Bouton libelle={libelleFermer ?? LIB_FERMER} onPress={onFermer} style={styles.bouton} />
      </EcranCentre>
    );
  }

  if (etat === "timeout") {
    return (
      <EcranCentre>
        <View style={[styles.ronde, styles.rondeDelai]}>
          <Icone nom="hourglass-outline" taille={36} couleur={theme.couleurs.avertissement} />
        </View>
        <Text style={[theme.typographie.titre2, styles.titre]}>{LIB_RETRAIT_TIMEOUT}</Text>
        <Text style={[theme.typographie.corps2, styles.message]}>{LIB_RETRAIT_TIMEOUT_MSG}</Text>
        <Bouton libelle={libelleFermer ?? LIB_RETOUR} onPress={onFermer} />
      </EcranCentre>
    );
  }

  if (etat === "echec") {
    const message = messageEchec
      ? messageEchec
      : transaction
      ? LIB_RETRAIT_ECHEC(formaterMontant(transaction.montant))
      : LIB_RETRAIT_ECHEC_DEFAUT;
    return (
      <EcranCentre>
        <EtatErreur message={message} onReessayer={onReessayer} principal />
      </EcranCentre>
    );
  }

  return null;
}

function EcranCentre({ children }: { children: ReactNode }) {
  return (
    <Ecran defilement={false}>
      <View style={styles.centre}>{children}</View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  centre: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    paddingBottom: 12,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
  message: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  bouton: {
    marginTop: 8,
  },
  ronde: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  rondeSucces: {
    backgroundColor: theme.couleurs.succes,
  },
  rondeDelai: {
    backgroundColor: theme.couleurs.avertissementClair,
  },
});
