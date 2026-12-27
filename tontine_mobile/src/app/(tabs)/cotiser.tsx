import { MentionFrais } from "@/components/ElementsRetrait";
import { useCallback, useRef, useState } from "react";
import { router } from "expo-router";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, LayoutAnimationConfig } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { AgeDonnees } from "@/components/AgeDonnees";
import { Carte } from "@/components/Carte";
import { CarnetDuMois } from "@/components/CarnetDuMois";
import { Bouton } from "@/components/Bouton";
import { EnTeteEcran } from "@/components/EnTeteEcran";
import { EtatErreur } from "@/components/EtatErreur";
import { FormulairePaiement } from "@/components/FormulairePaiement";
import { Icone } from "@/components/Icone";
import { EtatVide } from "@/components/EtatVide";
import { SqueletteCarnet, SqueletteMontantJour } from "@/components/SquelettesContenu";
import {
  EcranAttentePaiement,
  EcranDelaiPaiement,
  EcranEchecPaiement,
  EcranSuccesPaiement,
} from "@/components/EtatsPaiement";
import { theme } from "@/theme";
import { DEPLACEMENT_BLOC, entreeBloc, SORTIE_BLOC } from "@/constants/animations";
import {
  LIB_COMMENCER_NOUVEAU_CYCLE,
  LIB_COTISER,
  LIB_DU_AU,
  LIB_COTISER_SOUS_TITRE,
  LIB_CYCLE_BOUCLE,
  LIB_ERREUR_CARNET,
  LIB_JOURS_SELECTIONNES,
  LIB_MONTANT_DU_JOUR,
  LIB_PAS_DE_CYCLE,
  LIB_PAS_DE_CYCLE_MSG,
  LIB_PAYER,
  LIB_PAYER_MONTANT,
  LIB_PAYER_TOUT_LE_CYCLE,
  LIB_PROCHAIN_CYCLE_PREVU,
  LIB_TOTAL_SELECTION,
  LIB_TOUCHER_JOURS_A_PAYER,
  LIB_TOUT_DESELECTIONNER,
} from "@/constants/libelles";
import { useCycleEnCours, useLancerDepot, useProchainCycle } from "@/hooks/useRequetes";
import { usePaiementDepot } from "@/hooks/usePaiementDepot";
import { useSuiviPaiement } from "@/hooks/useSuiviPaiement";
import { ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { dateJourLocalISO, formaterDateCourte } from "@/utils/dates";
import { hapticErreur } from "@/utils/haptics";

export default function Cotiser() {
  const cycle = useCycleEnCours();
  const prochainCycle = useProchainCycle();
  const lancerDepot = useLancerDepot();
  const paiement = usePaiementDepot();
  const suivi = useSuiviPaiement();

  const [joursSelectionnes, setJoursSelectionnes] = useState<number[]>([]);
  /** Dépôt refusé avant d'être suivi (message du serveur). */
  const [messageEchec, setMessageEchec] = useState<string | null>(null);
  const [rafraichit, setRafraichit] = useState(false);

  const enCoursRef = useRef(false);

  const aujourdhui = dateJourLocalISO();
  const jours = cycle.data?.jours ?? [];
  const jourDuJour = jours.find((j) => j.datePrevue === aujourdhui);
  const montantJour = jourDuJour?.montantDu ?? cycle.data?.miseBase ?? 0;

  // Total indicatif des jours sélectionnés (affichage uniquement,
  // le vrai total vient du serveur au moment du POST /depots).
  const totalSelectionne = jours
    .filter((j) => joursSelectionnes.includes(j.id))
    .reduce((s, j) => s + j.montantDu - j.montantPaye, 0);
  const montantAPayer = joursSelectionnes.length > 0 ? totalSelectionne : montantJour;

  // Jours encore à payer dans le cycle (en retard, du jour ou à venir).
  const idsAPayer = jours.filter((j) => j.statut === "a_payer").map((j) => j.id);
  const toutSelectionne = idsAPayer.length > 0 && idsAPayer.every((id) => joursSelectionnes.includes(id));
  const estBoucle = cycle.data?.estBoucle === true;

  // Toujours la même fonction : le carnet ne redessine que la case touchée.
  const toggleJour = useCallback(
    (id: number) => setJoursSelectionnes((prev) => (prev.includes(id) ? prev.filter((j) => j !== id) : [...prev, id])),
    [],
  );
  const basculerTout = () => setJoursSelectionnes(toutSelectionne ? [] : idsAPayer);

  const recommencer = () => {
    suivi.reinitialiser();
    setMessageEchec(null);
    setJoursSelectionnes([]);
  };

  const payer = async () => {
    if (enCoursRef.current || !paiement.verifier()) return;
    enCoursRef.current = true;
    try {
      // Sans sélection manuelle : tableau vide → le backend choisit le jour
      // a_payer d'aujourd'hui. Avec sélection : ces jours (retard ou avance).
      const res = await lancerDepot.mutateAsync({ jourIds: joursSelectionnes, paiement: paiement.preparerDemande([aujourdhui, joursSelectionnes]) });
      paiement.demandeAcceptee();
      void suivi.suivre(res.transaction, res.urlPaiement);
    } catch (e) {
      paiement.demandeEchouee(e);
      const msg = e instanceof Error ? e.message : String(e);
      if (!(e instanceof ErreurApi)) console.error("[COTISER] Erreur payer():", msg, e);
      setMessageEchec(msg);
      hapticErreur();
    } finally {
      enCoursRef.current = false;
    }
  };

  const rafraichir = async () => {
    setRafraichit(true);
    await Promise.all([cycle.refetch(), prochainCycle.refetch()]);
    setRafraichit(false);
    recommencer();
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
        onVerifier={suivi.verifierANouveau}
        onRetour={recommencer}
        onAnnuler={suivi.demanderAnnulation}
        annulationEnCours={suivi.annulationEnCours}
      />
    );
  }
  if (suivi.etat === "succes" && suivi.transaction) {
    return <EcranSuccesPaiement transaction={suivi.transaction} onTerminer={recommencer} />;
  }
  if (suivi.etat === "echec" || messageEchec !== null) {
    // La sélection des jours est gardée pour réessayer.
    const reessayer = () => {
      suivi.reinitialiser();
      setMessageEchec(null);
    };
    return <EcranEchecPaiement message={messageEchec ?? ""} onReessayer={reessayer} />;
  }

  return (
    <Ecran
      defilement
      paddingBas={96}
      refreshControl={
        <RefreshControl refreshing={rafraichit} onRefresh={rafraichir} tintColor={theme.couleurs.primaire} />
      }
    >
      <View style={styles.contenu}>
        <EnTeteEcran titre={LIB_COTISER} sousTitre={LIB_COTISER_SOUS_TITRE} />

        {cycle.isSuccess && !cycle.data ? (
          // Pas de cycle en cours : on rappelle le cycle prévu, sinon on propose d'en lancer un.
          <Carte>
            {prochainCycle.data ? (
              <EtatVide
                icone="calendar-outline"
                titre={LIB_PAS_DE_CYCLE}
                message={LIB_PROCHAIN_CYCLE_PREVU(
                  formaterDateCourte(prochainCycle.data.dateDebut),
                  formaterDateCourte(prochainCycle.data.dateFin),
                )}
              />
            ) : (
              <EtatVide
                icone="calendar-outline"
                titre={LIB_PAS_DE_CYCLE}
                message={LIB_PAS_DE_CYCLE_MSG}
                action={
                  prochainCycle.isSuccess ? (
                    <Bouton libelle={LIB_COMMENCER_NOUVEAU_CYCLE} onPress={() => router.push("/nouveau-cycle")} />
                  ) : null
                }
              />
            )}
          </Carte>
        ) : (
          <>
            {/* Montant du jour */}
            <Animated.View entering={FadeIn.duration(260)}>
              {cycle.isPending ? (
                <SqueletteMontantJour />
              ) : (
                <Carte style={styles.carteMontant}>
                  <View style={styles.montantIcone}>
                    <Icone nom="today-outline" taille={22} couleur={theme.couleurs.primaire} />
                  </View>
                  <View style={styles.montantTextes}>
                    <Text style={[theme.typographie.corps2, styles.texteSecondaire]}>{LIB_MONTANT_DU_JOUR}</Text>
                    <Text style={[theme.typographie.montantGrand, styles.textePrimaire]}>
                      {formaterMontant(montantJour)}
                    </Text>
                  </View>
                </Carte>
              )}
            </Animated.View>

            <AgeDonnees requete={cycle} />
            {/* Carnet en mode sélection : jours en retard ou à venir */}
            {cycle.isPending ? (
              <SqueletteCarnet />
            ) : cycle.isError && !cycle.data ? (
              <Carte>
                <EtatErreur message={LIB_ERREUR_CARNET} onReessayer={() => cycle.refetch()} />
              </Carte>
            ) : cycle.data && cycle.data.jours.length > 0 ? (
              <Animated.View entering={entreeBloc(1)}>
                <Carte>
                  <Text style={[theme.typographie.corps2Medium, styles.textePrimaire, styles.dates]}>
                    {LIB_DU_AU(formaterDateCourte(cycle.data.dateDebut), formaterDateCourte(cycle.data.dateFin))}
                  </Text>
                  {estBoucle ? null : (
                    <Text style={[theme.typographie.corps2Medium, styles.labelCarnet]}>{LIB_TOUCHER_JOURS_A_PAYER}</Text>
                  )}
                  <CarnetDuMois
                    jours={cycle.data.jours}
                    modeSelection
                    joursSelectionnes={joursSelectionnes}
                    onToggleJour={toggleJour}
                  />
                  {idsAPayer.length > 1 ? (
                    <Bouton
                      libelle={toutSelectionne ? LIB_TOUT_DESELECTIONNER : LIB_PAYER_TOUT_LE_CYCLE}
                      onPress={basculerTout}
                      variante="secondaire"
                      iconeGauche={toutSelectionne ? "close-circle-outline" : "checkmark-done-outline"}
                      style={styles.boutonTout}
                    />
                  ) : null}
                </Carte>
              </Animated.View>
            ) : null}

            {/* Récapitulatif des jours sélectionnés */}
            {/* skipExiting : pas de sortie quand tout l'écran laisse la place au paiement. */}
            <LayoutAnimationConfig skipExiting>
              {joursSelectionnes.length > 0 ? (
                <Animated.View entering={entreeBloc()} exiting={SORTIE_BLOC}>
                  <Carte style={styles.recap}>
                    <View style={styles.recapLigne}>
                      <Text style={[theme.typographie.corps2Medium, styles.texteSecondaire]}>{LIB_JOURS_SELECTIONNES}</Text>
                      <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{joursSelectionnes.length}</Text>
                    </View>
                    <View style={styles.recapLigne}>
                      <Text style={[theme.typographie.corpsMedium, styles.textePrimaire]}>
                        {LIB_TOTAL_SELECTION}
                      </Text>
                      <Text style={[theme.typographie.montantMoyen, { color: theme.couleurs.primaire }]}>
                        {formaterMontant(totalSelectionne)}
                      </Text>
                    </View>
                  </Carte>
                </Animated.View>
              ) : null}
            </LayoutAnimationConfig>

            {estBoucle ? (
              <Carte style={styles.recap}>
                <View style={styles.recapLigne}>
                  <Icone nom="checkmark-circle-outline" taille={22} couleur={theme.couleurs.succes} />
                  <Text style={[theme.typographie.corps2Medium, styles.textePrimaire, styles.texteBoucle]}>
                    {LIB_CYCLE_BOUCLE}
                  </Text>
                </View>
              </Carte>
            ) : (
              <Animated.View layout={DEPLACEMENT_BLOC} style={styles.paiement}>
                <FormulairePaiement paiement={paiement} />
                <Bouton
                  libelle={montantAPayer > 0 ? LIB_PAYER_MONTANT(formaterMontant(montantAPayer)) : LIB_PAYER}
                  onPress={payer}
                  chargement={lancerDepot.isPending}
                  iconeGauche="card-outline"
                />
                <MentionFrais />
              </Animated.View>
            )}
          </>
        )}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  paiement: {
    gap: theme.espacements.interBloc,
  },
  contenu: {
    paddingHorizontal: theme.espacements.contenu,
    paddingTop: 12,
    gap: theme.espacements.interBloc,
    paddingBottom: 12,
  },
  textePrimaire: {
    color: theme.couleurs.textePrimaire,
  },
  texteSecondaire: {
    color: theme.couleurs.texteSecondaire,
  },
  carteMontant: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  montantIcone: {
    width: 48,
    height: 48,
    borderRadius: theme.rayons.pastille,
    backgroundColor: theme.couleurs.primaireTresClair,
    alignItems: "center",
    justifyContent: "center",
  },
  montantTextes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  dates: {
    marginBottom: 4,
  },
  labelCarnet: {
    color: theme.couleurs.texteSecondaire,
    marginBottom: 14,
  },
  recap: {
    gap: 8,
    backgroundColor: theme.couleurs.primaireTresClair,
    borderColor: theme.couleurs.primaireTresClair,
  },
  boutonTout: {
    marginTop: 16,
  },
  texteBoucle: {
    flex: 1,
  },
  recapLigne: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
});
