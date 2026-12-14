import { symboleDeviseCourant } from "@/utils/paysCourant";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { Champ } from "@/components/Champ";
import { Bouton } from "@/components/Bouton";
import { Icone } from "@/components/Icone";
import { BandeauRetour } from "@/components/BandeauRetour";
import { EtatErreur } from "@/components/EtatErreur";
import { FormulairePaiement } from "@/components/FormulairePaiement";
import { ChampMontant } from "@/components/ChampMontant";
import { MentionFrais } from "@/components/ElementsRetrait";
import { EcranAttentePaiement, EcranDelaiPaiement, EcranSuccesPaiement } from "@/components/EtatsPaiement";
import { useToast } from "@/components/Toast";
import { theme } from "@/theme";
import {
  POLLING_TRANSACTION_INTERVAL_MS,
  POLLING_TRANSACTION_DUREE_MAX_MS,
} from "@/constants/app";
import {
  LIB_NOUVEAU_PROJET,
  LIB_NOM_PROJET,
  LIB_OBJECTIF,
  LIB_OBJECTIF_AIDE,
  LIB_MONTANT_INITIAL,
  LIB_PROJET_CREE,
  LIB_PROJET_CREE_ZERO,
  LIB_DEPOSER,
  LIB_CREER_ET_PAYER,
  LIB_CREER_ET_PAYER_MONTANT,
  LIB_ERREUR_MONTANT_ENTIER,
  LIB_ERREUR_NOM_PROJET,
  LIB_ERREUR_OBJECTIF_ENTIER,
  LIB_ERREUR_OBJECTIF_OBLIGATOIRE,
  LIB_EXEMPLE_NOM_PROJET,
  LIB_EXEMPLE_OBJECTIF,
  LIB_EXEMPLE_PREMIER_DEPOT,
  LIB_PROJET_TIMEOUT_MSG,
  LIB_VOIR_LE_PROJET,
  LIB_VOIR_MES_PROJETS,
} from "@/constants/libelles";
import { useCreerEpargne, useInvaliderDonnees } from "@/hooks/useRequetes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { transactions, ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticSucces, hapticErreur } from "@/utils/haptics";
import { ouvrirPagePaiement } from "@/utils/paiement";
import type { EpargneVue, Transaction } from "@/api/types";

type EtatFlux =
  | "formulaire"
  | "attente_paiement"
  | "attente_confirmation"
  | "succes"
  | "succes_zero"
  | "timeout";

function valider(
  nom: string,
  montant: string,
  objectif: string,
): Record<string, string> {
  const errs: Record<string, string> = {};
  if (nom.trim().length < 2 || nom.trim().length > 100) {
    errs.nom = LIB_ERREUR_NOM_PROJET;
  }
  const montantN = Number(montant);
  if (!Number.isInteger(montantN) || montantN < 1) {
    errs.montant = LIB_ERREUR_MONTANT_ENTIER;
  }
  // Objectif obligatoire.
  if (objectif.trim() === "") {
    errs.objectif = LIB_ERREUR_OBJECTIF_OBLIGATOIRE;
  } else {
    const objectifN = Number(objectif);
    if (!Number.isInteger(objectifN) || objectifN < 1) {
      errs.objectif = LIB_ERREUR_OBJECTIF_ENTIER;
    }
  }
  return errs;
}

export default function NouveauProjet() {
  const creerEpargne = useCreerEpargne();
  const { afficher } = useToast();

  const [nom, setNom] = useState("");
  const [montant, setMontant] = useState("");
  const [objectif, setObjectif] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const [etat, setEtat] = useState<EtatFlux>("formulaire");
  const [transactionEnCours, setTransactionEnCours] = useState<Transaction | null>(null);
  const [epargneCreee, setEpargneCreee] = useState<EpargneVue | null>(null);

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
              // Le projet existe déjà, à 0 : on propose d'y déposer, sans le recréer.
              setEtat("succes_zero");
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
    const errs = valider(nom, montant, objectif);
    if (Object.keys(errs).length > 0) {
      setErreurs(errs);
      return;
    }
    setErreurs({});
    if (enCoursRef.current || !paiement.verifier()) return;
    enCoursRef.current = true;
    try {
      const res = await creerEpargne.mutateAsync({
        nom: nom.trim(),
        montantInitial: Number(montant),
        objectifMontant: Number(objectif),
        paiement: paiement.choix,
      });
      setEpargneCreee(res.epargne);
      setTransactionEnCours(res.transaction);
      paiement.memoriser();

      // Si le paiement FedaPay a échoué côté serveur, le projet existe à 0.
      if (res.transaction.statut === "echoue") {
        setEtat("succes_zero");
        return;
      }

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
      setErreurs({ _serveur: msg });
      hapticErreur();
      afficher(msg, "erreur");
    } finally {
      enCoursRef.current = false;
    }
  };

  // ── Écrans de flux ─────────────────────────────────────────────────────

  const allerAuxProjets = () => router.replace("/(tabs)/projets");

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
        message={LIB_PROJET_TIMEOUT_MSG}
        onRetour={allerAuxProjets}
        libelleRetour={LIB_VOIR_MES_PROJETS}
      />
    );
  }
  if (etat === "succes" && transactionEnCours) {
    return (
      <EcranSuccesPaiement
        transaction={transactionEnCours}
        titre={LIB_PROJET_CREE}
        libelleBouton={LIB_VOIR_LE_PROJET}
        onTerminer={() => (epargneCreee ? router.replace(`/projets/${epargneCreee.id}`) : allerAuxProjets())}
      />
    );
  }

  // Projet créé mais paiement échoué (projet à 0 FCFA).
  if (etat === "succes_zero" && epargneCreee) {
    return (
      <Ecran defilement={false}>
        <View style={styles.centre}>
          <View style={styles.rondeAvertissement}>
            <Icone nom="alert-circle-outline" taille={36} couleur={theme.couleurs.avertissement} />
          </View>
          <Text style={[theme.typographie.titre2, styles.titreCentre]}>{LIB_PROJET_CREE}</Text>
          <Text style={[theme.typographie.corps2, styles.messageCentre]}>{LIB_PROJET_CREE_ZERO(formaterMontant(0))}</Text>
          <Bouton
            libelle={LIB_DEPOSER}
            onPress={() => router.replace(`/projets/${epargneCreee.id}/deposer`)}
            iconeGauche="add-circle-outline"
          />
          <Bouton libelle={LIB_VOIR_MES_PROJETS} variante="secondaire" onPress={allerAuxProjets} />
        </View>
      </Ecran>
    );
  }

  // ── Formulaire ─────────────────────────────────────────────────────────
  const montantNombre = Number(montant) || 0;

  return (
    <Ecran paddingBas={24}>
      <View style={styles.contenu}>
        <BandeauRetour titre={LIB_NOUVEAU_PROJET} />

        <Carte style={styles.carte}>
          <Champ
            label={LIB_NOM_PROJET}
            value={nom}
            onChangeText={setNom}
            placeholder={LIB_EXEMPLE_NOM_PROJET}
            autoCapitalize="sentences"
            maxLength={100}
            erreur={erreurs.nom}
            iconeGauche="pencil-outline"
          />
          <View>
            <ChampMontant
              label={LIB_OBJECTIF(symboleDeviseCourant())}
              valeur={objectif}
              onChange={setObjectif}
              placeholder={LIB_EXEMPLE_OBJECTIF}
              erreur={erreurs.objectif}
            />
            <Text style={[theme.typographie.legende, styles.aide]}>{LIB_OBJECTIF_AIDE}</Text>
          </View>
        </Carte>

        <Carte style={styles.carte}>
          <ChampMontant
            label={LIB_MONTANT_INITIAL(symboleDeviseCourant())}
            valeur={montant}
            onChange={setMontant}
            placeholder={LIB_EXEMPLE_PREMIER_DEPOT}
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
          libelle={montantNombre > 0 ? LIB_CREER_ET_PAYER_MONTANT(formaterMontant(montantNombre)) : LIB_CREER_ET_PAYER}
          onPress={soumettre}
          chargement={creerEpargne.isPending}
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
  carte: {
    gap: theme.espacements.interChamp,
  },
  aide: {
    color: theme.couleurs.texteSecondaire,
    marginTop: 6,
  },
  centre: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16,
  },
  rondeAvertissement: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.couleurs.orClair,
    alignItems: "center",
    justifyContent: "center",
  },
  titreCentre: {
    color: theme.couleurs.textePrimaire,
    textAlign: "center",
  },
  messageCentre: {
    color: theme.couleurs.texteSecondaire,
    textAlign: "center",
  },
});
