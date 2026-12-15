import { symboleDeviseCourant } from "@/utils/paysCourant";
import { useRef, useState } from "react";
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
import { useCreerEpargne } from "@/hooks/useRequetes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { useSuiviPaiement } from "@/hooks/useSuiviPaiement";
import { ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { hapticErreur } from "@/utils/haptics";
import type { EpargneVue } from "@/api/types";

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

  const [epargneCreee, setEpargneCreee] = useState<EpargneVue | null>(null);

  const enCoursRef = useRef(false);
  const paiement = usePaiementDepot();
  const suivi = useSuiviPaiement();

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
        paiement: paiement.preparerDemande([nom.trim(), montant, objectif]),
      });
      setEpargneCreee(res.epargne);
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
      afficher(msg, "erreur");
    } finally {
      enCoursRef.current = false;
    }
  };

  // ── Écrans de flux ─────────────────────────────────────────────────────

  const allerAuxProjets = () => router.replace("/(tabs)/projets");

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
        message={LIB_PROJET_TIMEOUT_MSG}
        onRetour={allerAuxProjets}
        libelleRetour={LIB_VOIR_MES_PROJETS}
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
        titre={LIB_PROJET_CREE}
        libelleBouton={LIB_VOIR_LE_PROJET}
        onTerminer={() => (epargneCreee ? router.replace(`/projets/${epargneCreee.id}`) : allerAuxProjets())}
      />
    );
  }

  // Projet créé mais paiement échoué ou annulé (projet à 0) : on propose d'y
  // déposer, sans le recréer.
  if ((suivi.etat === "echec" || suivi.etat === "annule") && epargneCreee) {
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
    <Ecran paddingBas={24} entete={<BandeauRetour titre={LIB_NOUVEAU_PROJET} />}>
      <View style={styles.contenu}>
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
    backgroundColor: theme.couleurs.avertissementClair,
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
