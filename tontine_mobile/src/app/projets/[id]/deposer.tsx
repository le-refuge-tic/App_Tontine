import { symboleDeviseCourant } from "@/utils/paysCourant";
import { useCallback, useRef, useState } from "react";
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
  POLLING_TRANSACTION_INTERVAL_MS,
  POLLING_TRANSACTION_DUREE_MAX_MS,
} from "@/constants/app";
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
import { useAjouterDepotEpargne, useInvaliderDonnees } from "@/hooks/useRequetes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { transactions, ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticSucces, hapticErreur } from "@/utils/haptics";
import { ouvrirPagePaiement } from "@/utils/paiement";
import type { Transaction } from "@/api/types";

type EtatFlux =
  | "formulaire"
  | "attente_paiement"
  | "attente_confirmation"
  | "succes"
  | "echec"
  | "timeout";

export default function DeposerProjet() {
  // Route `/projets/42/deposer` → id = "42".
  const { id } = useLocalSearchParams<{ id: string }>();
  const idNum = parseInt(String(id), 10);

  const ajouterDepot = useAjouterDepotEpargne();

  const [montant, setMontant] = useState("");
  const montantNombre = Number(montant) || 0;
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [etat, setEtat] = useState<EtatFlux>("formulaire");
  const [transactionEnCours, setTransactionEnCours] = useState<Transaction | null>(null);
  const [messageEchec, setMessageEchec] = useState("");
  const enCoursRef = useRef(false);
  const paiement = usePaiementDepot();

  // Recharge projets et soldes quand le paiement est terminé : à la création
  // du dépôt, le serveur renvoyait encore l'ancien montant (paiement en attente).
  const invalider = useInvaliderDonnees();

  const pollStatut = useCallback(
    async (transactionId: number): Promise<void> => {
      return new Promise((resolve) => {
        const debut = Date.now();
        const intervalle = setInterval(async () => {
          try {
            const t = await transactions.obtenirTransaction(transactionId);
            setTransactionEnCours(t);
            if (t.statut === "reussi") {
              clearInterval(intervalle);
              invalider();
              setEtat("succes");
              hapticSucces();
              resolve();
            } else if (t.statut === "echoue") {
              clearInterval(intervalle);
              invalider();
              setEtat("echec");
              hapticErreur();
              resolve();
            } else if (Date.now() - debut > POLLING_TRANSACTION_DUREE_MAX_MS) {
              clearInterval(intervalle);
              invalider();
              setEtat("timeout");
              resolve();
            }
          } catch {
            /* erreurs réseau transitoires ignorées */
          }
        }, POLLING_TRANSACTION_INTERVAL_MS);
      });
    },
    [invalider],
  );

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
      const res = await ajouterDepot.mutateAsync({ id: idNum, montant: montantN, paiement: paiement.choix });
      setTransactionEnCours(res.transaction);
      paiement.memoriser();

      if (res.transaction.statut === "reussi") {
        setEtat("succes");
        hapticSucces();
        return;
      }
      if (res.urlPaiement) {
        setEtat("attente_paiement");
        await ouvrirPagePaiement(res.urlPaiement);
      }
      setEtat("attente_confirmation");
      await pollStatut(res.transaction.id);
    } catch (e) {
      const msg =
        e instanceof ErreurApi
          ? e.message
          : e instanceof Error
            ? e.message
            : String(e);
      setMessageEchec(msg);
      setErreurs({ _serveur: msg });
      hapticErreur();
    } finally {
      enCoursRef.current = false;
    }
  };

  if (etat === "attente_paiement" || etat === "attente_confirmation") {
    return (
      <EcranAttentePaiement
        enAttentePaiement={etat === "attente_paiement"}
        transaction={transactionEnCours}
        numeroPaiement={paiement.numeroAffiche}
      />
    );
  }
  if (etat === "timeout") {
    return (
      <EcranDelaiPaiement
        message={LIB_DEPOT_TIMEOUT_MSG}
        onRetour={() => router.back()}
        libelleRetour={LIB_RETOUR_PROJET}
      />
    );
  }
  if (etat === "succes" && transactionEnCours) {
    return (
      <EcranSuccesPaiement
        transaction={transactionEnCours}
        titre={LIB_DEPOT_REUSSI}
        libelleBouton={LIB_RETOUR_PROJET}
        onTerminer={() => router.back()}
      />
    );
  }
  if (etat === "echec") {
    return <EcranEchecPaiement message={messageEchec} onReessayer={() => setEtat("formulaire")} />;
  }

  return (
    <Ecran paddingBas={24}>
      <View style={styles.contenu}>
        <BandeauRetour titre={LIB_DEPOSER} />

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
