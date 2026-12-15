import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { EtatErreur } from "@/components/EtatErreur";
import { Icone } from "@/components/Icone";
import { theme } from "@/theme";
import {
  LIB_ANNULER_DEPOT,
  LIB_FERMER,
  LIB_PAIEMENT_ATTENTE_OPERATEUR,
  LIB_PAIEMENT_DEMANDE_SUR,
  LIB_PAIEMENT_ECHEC_DEFAUT,
  LIB_PAIEMENT_REUSSI,
  LIB_PAIEMENT_REVENIR,
  LIB_PAIEMENT_TIMEOUT,
  LIB_PAIEMENT_TIMEOUT_MSG,
  LIB_PAIEMENT_VALIDER_TELEPHONE,
  LIB_PAIEMENT_VERIFICATION,
  LIB_RETOUR,
  LIB_VERIFIER_A_NOUVEAU,
} from "@/constants/libelles";
import { formaterMontant } from "@/utils/formaterMontant";
import type { Transaction } from "@/api/types";

function EcranCentre({ children }: { children: ReactNode }) {
  return (
    <Ecran defilement={false}>
      <View style={styles.centre}>{children}</View>
    </Ecran>
  );
}

function BoutonAnnulerDepot({ onAnnuler, enCours }: { onAnnuler: () => void; enCours: boolean }) {
  return (
    <Bouton
      libelle={LIB_ANNULER_DEPOT}
      variante="secondaire"
      iconeGauche="close-outline"
      onPress={onAnnuler}
      chargement={enCours}
      style={styles.boutonFin}
    />
  );
}

/** Attente : paiement à valider sur le téléphone, puis confirmation de l'opérateur. */
export function EcranAttentePaiement({
  enAttentePaiement,
  transaction,
  numeroPaiement = null,
  onAnnuler,
  annulationEnCours = false,
}: {
  enAttentePaiement: boolean;
  /** Paiement direct : numéro affiché qui a reçu la demande à valider. */
  numeroPaiement?: string | null;
  transaction: Transaction | null;
  onAnnuler: () => void;
  annulationEnCours?: boolean;
}) {
  const surTelephone = enAttentePaiement || numeroPaiement !== null;
  return (
    <EcranCentre>
      <View style={styles.rondeAttente}>
        <Icone nom={surTelephone ? "phone-portrait-outline" : "time-outline"} taille={36} couleur={theme.couleurs.primaire} />
      </View>
      <Text style={[theme.typographie.titre2, styles.titre]} accessibilityLiveRegion="polite">
        {surTelephone ? LIB_PAIEMENT_VALIDER_TELEPHONE : LIB_PAIEMENT_VERIFICATION}
      </Text>
      {transaction ? (
        <Text style={[theme.typographie.montantGrand, { color: theme.couleurs.primaire }]}>
          {formaterMontant(transaction.montant)}
        </Text>
      ) : null}
      <Text style={[theme.typographie.corps2, styles.message]}>
        {numeroPaiement !== null
          ? LIB_PAIEMENT_DEMANDE_SUR(numeroPaiement)
          : enAttentePaiement
            ? LIB_PAIEMENT_REVENIR
            : LIB_PAIEMENT_ATTENTE_OPERATEUR}
      </Text>
      <BoutonAnnulerDepot onAnnuler={onAnnuler} enCours={annulationEnCours} />
    </EcranCentre>
  );
}

/** Succès : coche animée, montant payé, puis un bouton de sortie. */
export function EcranSuccesPaiement({
  transaction,
  onTerminer,
  titre = LIB_PAIEMENT_REUSSI,
  libelleBouton = LIB_FERMER,
  message,
}: {
  transaction: Transaction;
  onTerminer: () => void;
  titre?: string;
  libelleBouton?: string;
  /** Texte facultatif sous le montant (ex : solde à 0 après un échec). */
  message?: string;
}) {
  return (
    <EcranCentre>
      <Animated.View entering={APPARITION_SUCCES} style={styles.rondeSucces}>
        <Icone nom="checkmark" taille={40} couleur={theme.couleurs.blanc} />
      </Animated.View>
      <Text style={[theme.typographie.titre2, styles.titre]} accessibilityLiveRegion="polite">
        {titre}
      </Text>
      <Text style={[theme.typographie.montantGrand, { color: theme.couleurs.primaire }]}>
        {formaterMontant(transaction.montant)}
      </Text>
      {message ? <Text style={[theme.typographie.corps2, styles.message]}>{message}</Text> : null}
      <Bouton libelle={libelleBouton} onPress={onTerminer} style={styles.boutonFin} />
    </EcranCentre>
  );
}

/** Délai dépassé : l'opérateur n'a pas encore confirmé. */
export function EcranDelaiPaiement({
  onVerifier,
  onRetour,
  onAnnuler,
  annulationEnCours = false,
  message = LIB_PAIEMENT_TIMEOUT_MSG,
  libelleRetour = LIB_RETOUR,
}: {
  onVerifier: () => void;
  onRetour: () => void;
  onAnnuler: () => void;
  annulationEnCours?: boolean;
  message?: string;
  libelleRetour?: string;
}) {
  return (
    <EcranCentre>
      <View style={[styles.rondeAttente, { backgroundColor: theme.couleurs.avertissementClair }]}>
        <Icone nom="hourglass-outline" taille={36} couleur={theme.couleurs.avertissement} />
      </View>
      <Text style={[theme.typographie.titre2, styles.titre]}>{LIB_PAIEMENT_TIMEOUT}</Text>
      <Text style={[theme.typographie.corps2, styles.message]}>{message}</Text>
      <Bouton libelle={LIB_VERIFIER_A_NOUVEAU} onPress={onVerifier} iconeGauche="refresh-outline" style={styles.boutonFin} />
      <Bouton libelle={libelleRetour} variante="secondaire" onPress={onRetour} />
      <BoutonAnnulerDepot onAnnuler={onAnnuler} enCours={annulationEnCours} />
    </EcranCentre>
  );
}

/** Échec : message du serveur (ou message par défaut) et bouton réessayer. */
export function EcranEchecPaiement({ message, onReessayer }: { message: string; onReessayer: () => void }) {
  return (
    <EcranCentre>
      <Carte style={styles.carteEchec}>
        <EtatErreur message={message || LIB_PAIEMENT_ECHEC_DEFAUT} onReessayer={onReessayer} principal />
      </Carte>
    </EcranCentre>
  );
}

/**
 * Apparition du rond vert de succès : fondu et léger agrandissement (de 85 %
 * à 100 %), sans rebond. (Avant : ZoomIn en ressort, qui partait de zéro et
 * rebondissait, ressenti comme une pulsation trop forte.)
 */
export const APPARITION_SUCCES = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.85 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(350);

const styles = StyleSheet.create({
  centre: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  titre: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
  message: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
  rondeAttente: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  rondeSucces: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.couleurs.succes,
    alignItems: "center",
    justifyContent: "center",
  },
  boutonFin: {
    marginTop: 8,
  },
  carteEchec: {
    alignSelf: "stretch",
  },
});
