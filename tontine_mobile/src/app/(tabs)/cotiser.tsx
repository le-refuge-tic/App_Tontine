import { MentionFrais } from "@/components/ElementsRetrait";
import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { Ecran } from "@/components/Ecran";
import { Carte } from "@/components/Carte";
import { CarnetDuMois } from "@/components/CarnetDuMois";
import { Bouton } from "@/components/Bouton";
import { EnTeteEcran } from "@/components/EnTeteEcran";
import { EtatErreur } from "@/components/EtatErreur";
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
import { POLLING_TRANSACTION_INTERVAL_MS, POLLING_TRANSACTION_DUREE_MAX_MS } from "@/constants/app";
import {
  LIB_COMMENCER_NOUVEAU_CYCLE,
  LIB_COTISER,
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
import { useCycleEnCours, useLancerDepot, useInvaliderDonnees, useProchainCycle } from "@/hooks/useRequetes";
import { transactions, ErreurApi } from "@/api";
import { formaterMontant } from "@/utils/formaterMontant";
import { dateJourLocalISO, formaterDateCourte } from "@/utils/dates";
import { hapticSucces, hapticErreur } from "@/utils/haptics";
import { ouvrirPagePaiement } from "@/utils/paiement";
import type { Transaction } from "@/api/types";

type EtatPaiement = "selection" | "attente_paiement" | "attente_confirmation" | "succes" | "echec" | "timeout";

export default function Cotiser() {
  const cycle = useCycleEnCours();
  const prochainCycle = useProchainCycle();
  const lancerDepot = useLancerDepot();
  const invalider = useInvaliderDonnees();

  const [joursSelectionnes, setJoursSelectionnes] = useState<number[]>([]);
  const [etatPaiement, setEtatPaiement] = useState<EtatPaiement>("selection");
  const [transactionEnCours, setTransactionEnCours] = useState<Transaction | null>(null);
  const [messageEchec, setMessageEchec] = useState<string>("");
  const [rafraichit, setRafraichit] = useState(false);

  const enCoursRef = useRef(false);
  const intervalleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Arrête le suivi du statut si l'écran est quitté.
  useEffect(
    () => () => {
      if (intervalleRef.current) clearInterval(intervalleRef.current);
    },
    [],
  );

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

  const toggleJour = (id: number) =>
    setJoursSelectionnes((prev) => (prev.includes(id) ? prev.filter((j) => j !== id) : [...prev, id]));
  const basculerTout = () => setJoursSelectionnes(toutSelectionne ? [] : idsAPayer);

  const recommencer = () => {
    setEtatPaiement("selection");
    setJoursSelectionnes([]);
  };

  // Polling du statut de la transaction.
  const pollStatut = useCallback(
    (transactionId: number): Promise<void> =>
      new Promise((resolve) => {
        const debut = Date.now();
        const arreter = () => {
          if (intervalleRef.current) clearInterval(intervalleRef.current);
          intervalleRef.current = null;
          resolve();
        };
        intervalleRef.current = setInterval(async () => {
          try {
            const t = await transactions.obtenirTransaction(transactionId);
            setTransactionEnCours(t);
            if (t.statut === "reussi") {
              arreter();
              invalider();
              setEtatPaiement("succes");
              hapticSucces();
            } else if (t.statut === "echoue") {
              arreter();
              setEtatPaiement("echec");
              hapticErreur();
            } else if (Date.now() - debut > POLLING_TRANSACTION_DUREE_MAX_MS) {
              arreter();
              setEtatPaiement("timeout");
            }
          } catch {
            // Erreurs réseau transitoires ignorées pendant le polling.
          }
        }, POLLING_TRANSACTION_INTERVAL_MS);
      }),
    [invalider],
  );

  const payer = async () => {
    if (enCoursRef.current) return;
    enCoursRef.current = true;
    try {
      // Sans sélection manuelle : tableau vide → le backend choisit le jour
      // a_payer d'aujourd'hui. Avec sélection : ces jours (retard ou avance).
      const res = await lancerDepot.mutateAsync(joursSelectionnes);
      setTransactionEnCours(res.transaction);

      // Si la transaction est déjà réussie (démo ou anti-double-clic).
      if (res.transaction.statut === "reussi") {
        setEtatPaiement("succes");
        hapticSucces();
        return;
      }

      // Ouvrir le navigateur pour le paiement FedaPay.
      if (res.urlPaiement) {
        setEtatPaiement("attente_paiement");
        await ouvrirPagePaiement(res.urlPaiement);
      }

      // Une fois le navigateur fermé (ou si pas d'URL), passer en polling.
      setEtatPaiement("attente_confirmation");
      await pollStatut(res.transaction.id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!(e instanceof ErreurApi)) console.error("[COTISER] Erreur payer():", msg, e);
      setMessageEchec(msg);
      setEtatPaiement("echec");
      hapticErreur();
    } finally {
      enCoursRef.current = false;
    }
  };

  const verifierANouveau = async () => {
    if (!transactionEnCours) return;
    setEtatPaiement("attente_confirmation");
    await pollStatut(transactionEnCours.id);
  };

  const rafraichir = async () => {
    setRafraichit(true);
    await Promise.all([cycle.refetch(), prochainCycle.refetch()]);
    setRafraichit(false);
    recommencer();
  };

  if (etatPaiement === "attente_paiement" || etatPaiement === "attente_confirmation") {
    return (
      <EcranAttentePaiement enAttentePaiement={etatPaiement === "attente_paiement"} transaction={transactionEnCours} />
    );
  }
  if (etatPaiement === "timeout") {
    return <EcranDelaiPaiement onVerifier={verifierANouveau} onRetour={recommencer} />;
  }
  if (etatPaiement === "succes" && transactionEnCours) {
    return <EcranSuccesPaiement transaction={transactionEnCours} onTerminer={recommencer} />;
  }
  if (etatPaiement === "echec") {
    return <EcranEchecPaiement message={messageEchec} onReessayer={() => setEtatPaiement("selection")} />;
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

            {/* Carnet en mode sélection : jours en retard ou à venir */}
            {cycle.isPending ? (
              <SqueletteCarnet />
            ) : cycle.isError ? (
              <Carte>
                <EtatErreur message={LIB_ERREUR_CARNET} onReessayer={() => cycle.refetch()} />
              </Carte>
            ) : cycle.data && cycle.data.jours.length > 0 ? (
              <Animated.View entering={FadeInDown.duration(300).delay(60)}>
                <Carte>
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
                      variante="fantome"
                      iconeGauche={toutSelectionne ? "close-circle-outline" : "checkmark-done-outline"}
                      style={styles.boutonTout}
                    />
                  ) : null}
                </Carte>
              </Animated.View>
            ) : null}

            {/* Récapitulatif des jours sélectionnés */}
            {joursSelectionnes.length > 0 ? (
              <Animated.View entering={FadeInDown.duration(220)}>
                <Carte style={styles.recap}>
                  <View style={styles.recapLigne}>
                    <Text style={[theme.typographie.corps2Medium, styles.texteSecondaire]}>{LIB_JOURS_SELECTIONNES}</Text>
                    <Text style={[theme.typographie.corps2Medium, styles.textePrimaire]}>{joursSelectionnes.length}</Text>
                  </View>
                  <View style={styles.recapLigne}>
                    <Text style={[theme.typographie.corpsMedium, { color: theme.couleurs.primaireFonce }]}>
                      {LIB_TOTAL_SELECTION}
                    </Text>
                    <Text style={[theme.typographie.montantMoyen, { color: theme.couleurs.primaire }]}>
                      {formaterMontant(totalSelectionne)}
                    </Text>
                  </View>
                </Carte>
              </Animated.View>
            ) : null}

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
              <>
                <Bouton
                  libelle={montantAPayer > 0 ? LIB_PAYER_MONTANT(formaterMontant(montantAPayer)) : LIB_PAYER}
                  onPress={payer}
                  chargement={lancerDepot.isPending}
                  iconeGauche="card-outline"
                />
                <MentionFrais />
              </>
            )}
          </>
        )}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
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
  labelCarnet: {
    color: theme.couleurs.texteSecondaire,
    marginBottom: 14,
  },
  recap: {
    gap: 8,
    backgroundColor: theme.couleurs.primaireTresClair,
  },
  boutonTout: {
    marginTop: 12,
    alignSelf: "flex-start",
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
