import { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { VersementAFaire } from "@/api/types";
import { BandeauRetour } from "@/components/BandeauRetour";
import { Bouton } from "@/components/Bouton";
import { Carte } from "@/components/Carte";
import { CaseACocher } from "@/components/CaseACocher";
import { Ecran } from "@/components/Ecran";
import { AvertissementRetrait, MentionFrais } from "@/components/ElementsRetrait";
import { EtatErreur } from "@/components/EtatErreur";
import {
  EcranAttentePaiement,
  EcranDelaiPaiement,
  EcranEchecPaiement,
  EcranSuccesPaiement,
} from "@/components/EtatsPaiement";
import { EtatVide } from "@/components/EtatVide";
import { FormulairePaiement } from "@/components/FormulairePaiement";
import { LigneApercu } from "@/components/LigneApercu";
import { CarteSquelette, Squelette } from "@/components/Squelette";
import {
  LIB_DEPOT_TIMEOUT_MSG,
  LIB_GROUPE_AIDE_NON_REMBOURSEE,
  LIB_GROUPE_ERREUR,
  LIB_GROUPE_FRAIS,
  LIB_GROUPE_PAIEMENT_EN_COURS,
  LIB_GROUPE_PAYER,
  LIB_GROUPE_PAYER_MONTANT,
  LIB_GROUPE_PAYER_POUR,
  LIB_GROUPE_RETARD,
  LIB_GROUPE_RETOUR,
  LIB_GROUPE_RIEN_A_PAYER,
  LIB_GROUPE_RIEN_A_PAYER_MSG,
  LIB_GROUPE_TOUR,
  LIB_GROUPE_TOURS_A_PAYER,
  LIB_GROUPE_VERSEMENT_REUSSI,
  LIB_GROUPE_VERSEMENTS,
  LIB_TOTAL_SELECTION,
} from "@/constants/libelles";
import { useApercuVersement, useGroupe, usePayerGroupe } from "@/hooks/useGroupes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { useSuiviPaiement } from "@/hooks/useSuiviPaiement";
import { theme } from "@/theme";
import { formaterDateAnnee } from "@/utils/dates";
import { formaterMontant } from "@/utils/formaterMontant";
import { messageErreurGroupe } from "@/utils/groupes";
import { hapticErreur } from "@/utils/haptics";

/** Coché au départ : tous les retards, sinon le prochain tour. */
function choixInitial(versements: VersementAFaire[]): number[] {
  const retards = versements.filter((v) => v.enRetard);
  return (retards.length > 0 ? retards : versements.slice(0, 1)).map((v) => v.numero);
}

/**
 * Payer un ou plusieurs tours, même en avance. Avec `?pour=12`, le chef du
 * groupe paie à la place du membre 12. Les montants viennent du serveur.
 */
export default function PayerGroupe() {
  const params = useLocalSearchParams<{ id: string; pour?: string }>();
  const id = Number(params.id);
  const pourMembreId = params.pour ? Number(params.pour) : undefined;

  const groupe = useGroupe(id);
  const payer = usePayerGroupe();
  const paiement = usePaiementDepot();
  const suivi = useSuiviPaiement();
  const [choix, setChoix] = useState<number[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const enCoursRef = useRef(false);

  const argent = groupe.data?.argent;
  const versements =
    (pourMembreId === undefined
      ? argent?.mesVersements
      : argent?.aPayerPourAutrui?.find((a) => a.membreId === pourMembreId)?.versements) ?? [];
  // Un tour payé entre-temps disparaît de la liste, donc du choix.
  const tours = (choix ?? choixInitial(versements)).filter((n) => versements.some((v) => v.numero === n));
  const apercu = useApercuVersement(id, { tours, pourMembreId }, suivi.etat === "aucun");
  const nom = groupe.data?.membres.find((m) => m.membreId === pourMembreId)?.nom;
  const titre = nom ? LIB_GROUPE_PAYER_POUR(nom) : LIB_GROUPE_PAYER;

  const basculer = (numero: number) => {
    setErreur(null);
    setChoix((tours.includes(numero) ? tours.filter((n) => n !== numero) : [...tours, numero]).sort((a, b) => a - b));
  };

  const soumettre = async () => {
    if (enCoursRef.current || !paiement.verifier()) return;
    enCoursRef.current = true;
    setErreur(null);
    try {
      const res = await payer.mutateAsync({
        id,
        choix: { tours, pourMembreId },
        paiement: paiement.preparerDemande([id, pourMembreId ?? null, tours]),
      });
      paiement.demandeAcceptee();
      void suivi.suivre(res.transaction, res.urlPaiement);
    } catch (e) {
      paiement.demandeEchouee(e);
      setErreur(messageErreurGroupe(e));
      hapticErreur();
    } finally {
      enCoursRef.current = false;
    }
  };

  if (suivi.etat === "attente_paiement" || suivi.etat === "attente_confirmation") {
    return (
      <EcranAttentePaiement
        enAttentePaiement={suivi.etat === "attente_paiement"}
        transaction={suivi.transaction}
        numeroPaiement={paiement.numeroAffiche}
        onAnnuler={suivi.demanderAnnulation}
        annulationEnCours={suivi.annulationEnCours}
      />
    );
  }
  if (suivi.etat === "timeout") {
    return (
      <EcranDelaiPaiement
        message={LIB_DEPOT_TIMEOUT_MSG}
        onRetour={() => router.back()}
        libelleRetour={LIB_GROUPE_RETOUR}
        onVerifier={suivi.verifierANouveau}
        onAnnuler={suivi.demanderAnnulation}
        annulationEnCours={suivi.annulationEnCours}
      />
    );
  }
  if (suivi.etat === "succes" && suivi.transaction) {
    return (
      <EcranSuccesPaiement
        transaction={suivi.transaction}
        titre={LIB_GROUPE_VERSEMENT_REUSSI}
        libelleBouton={LIB_GROUPE_RETOUR}
        onTerminer={() => router.back()}
      />
    );
  }
  if (suivi.etat === "echec") {
    return <EcranEchecPaiement message="" onReessayer={suivi.reinitialiser} />;
  }

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={titre} />}>
      <View style={styles.contenu}>
        {!groupe.data ? (
          groupe.isError ? (
            <EtatErreur message={LIB_GROUPE_ERREUR} onReessayer={() => void groupe.refetch()} />
          ) : (
            <CarteSquelette />
          )
        ) : versements.length === 0 ? (
          <Carte>
            <EtatVide icone="checkmark-circle-outline" titre={LIB_GROUPE_RIEN_A_PAYER} message={LIB_GROUPE_RIEN_A_PAYER_MSG} />
          </Carte>
        ) : (
          <>
            {nom ? <AvertissementRetrait message={LIB_GROUPE_AIDE_NON_REMBOURSEE(nom)} /> : null}
            <Carte style={styles.carte}>
              <Text style={[theme.typographie.titre3, styles.primaire]}>{LIB_GROUPE_TOURS_A_PAYER}</Text>
              {versements.map((v) => (
                <LigneVersement key={v.numero} versement={v} coche={tours.includes(v.numero)} onChange={() => basculer(v.numero)} />
              ))}
            </Carte>

            {tours.length > 0 ? (
              <Carte style={styles.carte}>
                {apercu.data ? (
                  <>
                    <LigneApercu label={LIB_GROUPE_VERSEMENTS} valeur={formaterMontant(apercu.data.montant)} />
                    {apercu.data.frais > 0 ? (
                      <LigneApercu label={LIB_GROUPE_FRAIS} valeur={formaterMontant(apercu.data.frais)} />
                    ) : null}
                    <LigneApercu label={LIB_TOTAL_SELECTION} valeur={formaterMontant(apercu.data.total)} gras />
                  </>
                ) : apercu.isError ? (
                  <EtatErreur message={messageErreurGroupe(apercu.error)} onReessayer={() => void apercu.refetch()} />
                ) : (
                  <Squelette height={48} />
                )}
              </Carte>
            ) : null}

            <FormulairePaiement paiement={paiement} />

            {erreur ? (
              <Text style={[theme.typographie.corps2, styles.danger]} accessibilityRole="alert">
                {erreur}
              </Text>
            ) : null}
            <Bouton
              libelle={apercu.data && tours.length > 0 ? LIB_GROUPE_PAYER_MONTANT(formaterMontant(apercu.data.total)) : LIB_GROUPE_PAYER}
              onPress={() => void soumettre()}
              chargement={payer.isPending}
              desactive={tours.length === 0 || !apercu.data}
              iconeGauche="card-outline"
            />
            {apercu.data?.frais === 0 ? <MentionFrais /> : null}
          </>
        )}
      </View>
    </Ecran>
  );
}

function LigneVersement({ versement: v, coche, onChange }: { versement: VersementAFaire; coche: boolean; onChange: () => void }) {
  const date = formaterDateAnnee(v.date);
  const montant = formaterMontant(v.reste);
  const etat = v.enAttente ? LIB_GROUPE_PAIEMENT_EN_COURS : v.enRetard ? LIB_GROUPE_RETARD : null;
  return (
    <CaseACocher
      coche={coche}
      onChange={onChange}
      libelleAccessibilite={[LIB_GROUPE_TOUR(v.numero), date, montant, etat].filter(Boolean).join(", ")}
    >
      <View style={styles.ligne}>
        <View style={styles.textes}>
          <Text style={[theme.typographie.corpsMedium, styles.primaire]}>{LIB_GROUPE_TOUR(v.numero)}</Text>
          <Text style={[theme.typographie.legende, styles.secondaire]}>{date}</Text>
          {etat ? (
            <Text style={[theme.typographie.legende, v.enAttente ? styles.secondaire : styles.danger]}>{etat}</Text>
          ) : null}
        </View>
        <Text style={[theme.typographie.montantPetit, styles.primaire]}>{montant}</Text>
      </View>
    </CaseACocher>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
  },
  carte: {
    gap: 12,
  },
  ligne: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  textes: {
    flex: 1,
    minWidth: 0,
  },
  primaire: {
    color: theme.couleurs.textePrimaire,
  },
  secondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  danger: {
    color: theme.couleurs.danger,
  },
});
