import { symboleDeviseCourant } from "@/utils/paysCourant";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { Bouton } from "@/components/Bouton";
import { BandeauRetour } from "@/components/BandeauRetour";
import { EtatErreur } from "@/components/EtatErreur";
import { FormulairePaiement } from "@/components/FormulairePaiement";
import { ChampMontant } from "@/components/ChampMontant";
import { MentionFrais } from "@/components/ElementsRetrait";
import {
  EcranAttentePaiement,
  EcranDelaiPaiement,
  EcranEchecPaiement,
  EcranSuccesPaiement,
} from "@/components/EtatsPaiement";
import { theme } from "@/theme";
import {
  LIB_DEPOSER,
  LIB_DEPOSER_ARGENT_MONTANT,
  LIB_DEPOT_REUSSI,
  LIB_DEPOT_TIMEOUT_MSG,
  LIB_ERREUR_ID_PROJET,
  LIB_ERREUR_MONTANT_ENTIER,
  LIB_EXEMPLE_DEPOT,
  LIB_MONTANT_DEPOT,
  LIB_RETOUR_PROJET,
} from "@/constants/libelles";
import { useAjouterDepotEpargne } from "@/hooks/useRequetes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { useSuiviPaiement } from "@/hooks/useSuiviPaiement";
import { ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticErreur } from "@/utils/haptics";

export default function DeposerProjet() {
  // Route `/projets/42/deposer` → id = "42".
  const { id } = useLocalSearchParams<{ id: string }>();
  const idNum = parseInt(String(id), 10);

  const ajouterDepot = useAjouterDepotEpargne();

  const [montant, setMontant] = useState("");
  const montantNombre = Number(montant) || 0;
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const enCoursRef = useRef(false);
  const paiement = usePaiementDepot();
  const suivi = useSuiviPaiement();

  const soumettre = async () => {
    const montantN = Number(montant);
    if (!Number.isInteger(montantN) || montantN < 1) {
      setErreurs({ montant: LIB_ERREUR_MONTANT_ENTIER });
      return;
    }
    if (isNaN(idNum)) {
      setErreurs({ _serveur: LIB_ERREUR_ID_PROJET });
      return;
    }
    setErreurs({});
    if (enCoursRef.current || !paiement.verifier()) return;
    enCoursRef.current = true;
    try {
      const res = await ajouterDepot.mutateAsync({ id: idNum, montant: montantN, paiement: paiement.preparerDemande([idNum, montantN]) });
      paiement.demandeAcceptee();
      void suivi.suivre(res.transaction, res.urlPaiement);
    } catch (e) {
      paiement.demandeEchouee(e);
      const msg =
        e instanceof ErreurApi
          ? e.message
          : e instanceof Error
            ? e.message
            : String(e);
      setErreurs({ _serveur: msg });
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
        libelleRetour={LIB_RETOUR_PROJET}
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
        titre={LIB_DEPOT_REUSSI}
        libelleBouton={LIB_RETOUR_PROJET}
        onTerminer={() => router.back()}
      />
    );
  }
  if (suivi.etat === "echec") {
    return <EcranEchecPaiement message="" onReessayer={suivi.reinitialiser} />;
  }

  return (
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_DEPOSER} />}>
      <View style={styles.contenu}>
        <Carte>
          <ChampMontant
            label={LIB_MONTANT_DEPOT(symboleDeviseCourant())}
            valeur={montant}
            onChange={setMontant}
            placeholder={LIB_EXEMPLE_DEPOT}
            erreur={erreurs.montant}
          />
        </Carte>

        <FormulairePaiement paiement={paiement} />

        {erreurs._serveur ? (
          <Carte>
            <EtatErreur message={erreurs._serveur} onReessayer={() => setErreurs({})} />
          </Carte>
        ) : null}

        <Bouton
          libelle={montantNombre > 0 ? LIB_DEPOSER_ARGENT_MONTANT(formaterMontant(montantNombre)) : LIB_DEPOSER}
          onPress={soumettre}
          chargement={ajouterDepot.isPending}
          desactive={montantNombre <= 0}
          iconeGauche="card-outline"
        />
        <MentionFrais />
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
    paddingBottom: 24,
  },
});
