import { StyleSheet, Text, View } from "react-native";
import { theme } from "@/theme";
import {
  LIB_APERCU_CALCUL,
  LIB_APERCU_INDISPONIBLE,
  LIB_APERCU_MENTION,
  LIB_APERCU_TITRE,
  LIB_FRAIS_DE_RETRAIT,
  LIB_NET_ESTIME,
  LIB_RETRAIT_NON_REALISABLE,
  LIB_SAISIR_MONTANT,
  LIB_TAUX,
  LIB_TU_RECEVRAS,
} from "@/constants/libelles";
import { ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { formaterTaux } from "@/utils/formaterTaux";
import { lireErreurKycRequis } from "@/utils/kyc";
import { Carte } from "./Carte";
import { EncadreKycRequis } from "./EncadreKycRequis";
import { Icone } from "./Icone";
import { LigneApercu } from "./LigneApercu";
import { Squelette } from "./Squelette";

/** Chiffres d'un aperçu de retrait, tous calculés par le serveur. */
export interface ChiffresApercuRetrait {
  tauxApplicable: number;
  retenue: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

interface Props {
  apercu: ChiffresApercuRetrait | undefined;
  /** Vrai = retenue « à terme » (vert), faux = pénalité (jaune foncé). */
  aTerme: boolean;
  /**
   * Phrase d'explication du taux (reçoit le taux déjà formaté, ex. « 2,75 »).
   * null = aucune phrase (ex. cotisation sans pénalité).
   */
  messageTaux: (taux: string) => string | null;
  /** Libellé de la ligne de retenue (pénalité ou frais de tenue). */
  libelleRetenue: string;
  enChargement: boolean;
  erreur: Error | null;
}

/** Carte « Aperçu du retrait » commune à la cotisation et aux projets. */
export function CarteApercuRetrait({ apercu, aTerme, messageTaux, libelleRetenue, enChargement, erreur }: Props) {
  const entete = (
    <View style={styles.tete}>
      <Icone nom="receipt-outline" taille={18} couleur={theme.couleurs.primaire} />
      <Text style={[theme.typographie.titre3, styles.textePrimaire]}>{LIB_APERCU_TITRE}</Text>
    </View>
  );

  // Au-delà du plafond sans KYC : explication et accès à la vérification.
  const kycRequis = lireErreurKycRequis(erreur);
  if (!apercu && kycRequis && erreur) {
    return (
      <Carte style={styles.carte}>
        {entete}
        <EncadreKycRequis detail={kycRequis} message={erreur.message} />
      </Carte>
    );
  }

  if (!apercu) {
    let message = LIB_SAISIR_MONTANT;
    if (erreur) message = erreur instanceof ErreurApi ? erreur.message : LIB_APERCU_INDISPONIBLE;
    else if (enChargement) message = LIB_APERCU_CALCUL;
    return (
      <Carte style={styles.carte}>
        {entete}
        {enChargement && !erreur ? <Squelette width="60%" height={14} /> : null}
        <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{message}</Text>
      </Carte>
    );
  }

  const taux = formaterTaux(apercu.tauxApplicable);
  const message = messageTaux(taux);
  return (
    <Carte style={styles.carte}>
      {entete}
      {message ? (
        <Text
          style={[theme.typographie.corps2, { color: aTerme ? theme.couleurs.succes : theme.couleurs.avertissement }]}
        >
          {message}
        </Text>
      ) : null}
      {apercu.retenue > 0 ? (
        <>
          <LigneApercu label={LIB_TAUX} valeur={`${taux} %`} />
          <LigneApercu
            label={libelleRetenue}
            valeur={`− ${formaterMontant(apercu.retenue)}`}
            couleur={theme.couleurs.avertissement}
          />
        </>
      ) : null}
      {apercu.frais > 0 ? <LigneApercu label={LIB_FRAIS_DE_RETRAIT} valeur={`− ${formaterMontant(apercu.frais)}`} /> : null}

      <View style={styles.net} accessibilityLabel={`${LIB_NET_ESTIME} : ${formaterMontant(apercu.netEstime)}`}>
        <Text style={[theme.typographie.corps2Medium, { color: theme.couleurs.textePrimaire }]}>{LIB_TU_RECEVRAS}</Text>
        <Text style={[theme.typographie.montantMoyen, { color: theme.couleurs.primaire }]}>
          {formaterMontant(apercu.netEstime)}
        </Text>
      </View>
      <Text style={[theme.typographie.legende, styles.mention]}>{LIB_APERCU_MENTION}</Text>

      {!apercu.estRealisable ? (
        <Text style={[theme.typographie.corps2, { color: theme.couleurs.danger }]}>{LIB_RETRAIT_NON_REALISABLE}</Text>
      ) : null}
    </Carte>
  );
}

const styles = StyleSheet.create({
  carte: {
    gap: 10,
  },
  tete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  net: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 4,
    backgroundColor: theme.couleurs.primaireTresClair,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  mention: {
    color: theme.couleurs.texteSecondaire,
    fontStyle: "italic",
  },
});
