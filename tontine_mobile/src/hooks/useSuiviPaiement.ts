import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { POLLING_TRANSACTION_DUREE_MAX_MS, POLLING_TRANSACTION_INTERVAL_MS } from "@/constants/app";
import {
  LIB_ANNULATION_DEJA_PAYE,
  LIB_ANNULATION_PAIEMENT_RECU,
  LIB_ANNULER_DEPOT,
  LIB_ANNULER_DEPOT_MESSAGE,
  LIB_ANNULER_DEPOT_TITRE,
  LIB_CONTINUER_ATTENDRE,
  LIB_DEPOT_ANNULE,
  LIB_ERREUR_ANNULATION,
} from "@/constants/libelles";
import { transactions, ErreurApi } from "@/api";
import type { Transaction } from "@/api/types";
import { useToast } from "@/components/Toast";
import { hapticErreur, hapticSucces } from "@/utils/haptics";
import { ouvrirPagePaiement } from "@/utils/paiement";
import { useInvaliderDonnees } from "./useRequetes";

export type EtatSuivi =
  /** Aucun paiement suivi : l'écran montre son formulaire. */
  | "aucun"
  | "attente_paiement"
  | "attente_confirmation"
  | "succes"
  | "echec"
  | "annule"
  | "timeout";

const attendre = (ms: number) => new Promise<void>((resoudre) => setTimeout(resoudre, ms));

/**
 * Suivi d'un dépôt, commun à la cotisation et aux projets : page de paiement
 * éventuelle, statut redemandé au serveur jusqu'au résultat, annulation.
 *
 * Le résultat vient toujours du serveur : l'app ne décide jamais seule qu'un
 * dépôt est réussi ou annulé.
 */
export function useSuiviPaiement() {
  const invalider = useInvaliderDonnees();
  const { afficher } = useToast();

  const [etat, setEtat] = useState<EtatSuivi>("aucun");
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [annulationEnCours, setAnnulationEnCours] = useState(false);

  // Numéro du suivi actif. Le changer arrête l'ancien suivi : une réponse du
  // serveur arrivée en retard est alors ignorée.
  const suiviActif = useRef(0);
  const annulationRef = useRef(false);
  const ecranOuvert = useRef(true);

  // Écran quitté : plus aucun suivi (le serveur, lui, continue de vérifier).
  useEffect(() => {
    ecranOuvert.current = true;
    return () => {
      ecranOuvert.current = false;
    };
  }, []);

  /** Affiche le résultat d'une transaction terminée. Faux si elle est encore en attente. */
  const conclure = (t: Transaction): boolean => {
    setTransaction(t);
    if (t.statut === "en_attente") return false;
    invalider();
    if (t.statut === "reussi") {
      setEtat("succes");
      hapticSucces();
    } else if (t.statut === "annule") {
      setEtat("annule");
    } else {
      setEtat("echec");
      hapticErreur();
    }
    return true;
  };

  const interroger = async (id: number) => {
    const numero = ++suiviActif.current;
    const actif = () => ecranOuvert.current && suiviActif.current === numero;
    const debut = Date.now();
    setEtat("attente_confirmation");

    while (actif()) {
      await attendre(POLLING_TRANSACTION_INTERVAL_MS);
      if (!actif()) return;
      try {
        const t = await transactions.obtenirTransaction(id);
        if (!actif() || conclure(t)) return;
      } catch {
        // Erreur réseau passagère : on réessaie jusqu'au délai maximal.
        if (!actif()) return;
      }
      if (Date.now() - debut > POLLING_TRANSACTION_DUREE_MAX_MS) {
        invalider();
        setEtat("timeout");
        return;
      }
    }
  };

  /** Suit un dépôt qui vient d'être créé (ouvre la page de paiement s'il y en a une). */
  const suivre = async (t: Transaction, urlPaiement: string | null) => {
    // Écran quitté pendant la création du dépôt.
    if (!ecranOuvert.current || conclure(t)) return;
    if (urlPaiement) {
      const numero = ++suiviActif.current;
      setEtat("attente_paiement");
      try {
        await ouvrirPagePaiement(urlPaiement);
      } catch {
        // Page impossible à ouvrir : le membre peut annuler depuis l'attente.
      }
      // Écran quitté ou dépôt annulé pendant ce temps.
      if (!ecranOuvert.current || suiviActif.current !== numero) return;
    }
    await interroger(t.id);
  };

  const annuler = async (id: number) => {
    if (annulationRef.current) return;
    annulationRef.current = true;
    setAnnulationEnCours(true);
    // Le suivi continue pendant la demande : si elle échoue, rien n'est perdu.
    const numero = suiviActif.current;
    try {
      const t = await transactions.annulerTransaction(id);
      // Le suivi a déjà affiché le résultat, ou l'écran a été quitté.
      if (!ecranOuvert.current || suiviActif.current !== numero) return;
      suiviActif.current += 1;
      if (t.statut === "en_attente") {
        // Payé, mais pas encore enregistré par le serveur : on reprend l'attente.
        afficher(LIB_ANNULATION_PAIEMENT_RECU, "info");
        void interroger(id);
        return;
      }
      conclure(t);
      if (t.statut === "reussi") afficher(LIB_ANNULATION_DEJA_PAYE, "succes");
      else if (t.statut === "annule") afficher(LIB_DEPOT_ANNULE, "info");
    } catch (e) {
      afficher(e instanceof ErreurApi ? e.message : LIB_ERREUR_ANNULATION, "erreur");
    } finally {
      annulationRef.current = false;
      setAnnulationEnCours(false);
    }
  };

  /** Demande confirmation, puis annule le dépôt suivi. */
  const demanderAnnulation = () => {
    if (!transaction) return;
    const { id } = transaction;
    Alert.alert(
      LIB_ANNULER_DEPOT_TITRE,
      LIB_ANNULER_DEPOT_MESSAGE,
      [
        { text: LIB_CONTINUER_ATTENDRE, style: "cancel" },
        { text: LIB_ANNULER_DEPOT, style: "destructive", onPress: () => void annuler(id) },
      ],
      { cancelable: true },
    );
  };

  return {
    etat,
    transaction,
    annulationEnCours,
    suivre,
    demanderAnnulation,
    /** Après le délai maximal : reprend l'attente. */
    verifierANouveau: () => {
      if (transaction) void interroger(transaction.id);
    },
    /** Revient au formulaire. */
    reinitialiser: () => {
      suiviActif.current += 1;
      setEtat("aucun");
      setTransaction(null);
    },
  };
}
