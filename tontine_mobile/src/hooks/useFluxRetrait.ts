import { useCallback, useEffect, useRef, useState } from "react";
import { POLLING_TRANSACTION_INTERVAL_MS, POLLING_TRANSACTION_DUREE_MAX_MS } from "@/constants/app";
import { LIB_RETRAIT_ERREUR_DEFAUT } from "@/constants/libelles";
import { transactions, ErreurApi } from "@/api";
import { lireErreurKycRequis } from "@/utils/kyc";
import type { ResultatRetrait } from "@/api/retraits";
import type { Transaction } from "@/api/types";
import { hapticSucces, hapticErreur } from "@/utils/haptics";
import { useInvaliderDonnees, useVerifierCodeRetrait } from "./useRequetes";

export type EtatRetrait = "formulaire" | "attente" | "succes" | "echec" | "timeout";

/** Envoie le retrait avec le jeton obtenu après vérification du code. */
export type EnvoyerRetrait = (jetonRetrait: string) => Promise<ResultatRetrait>;

// Erreurs serveur après envoi : on ferme la feuille de code (jeton consommé,
// conflit, montant refusé, paiement indisponible).
const STATUTS_ERREUR_GLOBALE = [401, 409, 422, 503];

/**
 * Flux commun aux retraits (cotisation et projet) : code de retrait → jeton →
 * envoi → suivi du statut de la transaction jusqu'à réussite, échec ou délai.
 */
export function useFluxRetrait(envoyer: EnvoyerRetrait) {
  const verifierCode = useVerifierCodeRetrait();
  const invalider = useInvaliderDonnees();

  const [etat, setEtat] = useState<EtatRetrait>("formulaire");
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [feuilleVisible, setFeuilleVisible] = useState(false);
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  // Raison renvoyée par le serveur, affichée sur l'écran d'échec.
  const [messageEchec, setMessageEchec] = useState<string | null>(null);
  const [cleReinitCode, setCleReinitCode] = useState(0);
  // Anti-double-envoi : empêche deux envois simultanés.
  const enCoursRef = useRef(false);
  const intervalleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Arrête le suivi du statut si l'écran est quitté.
  useEffect(
    () => () => {
      if (intervalleRef.current) clearInterval(intervalleRef.current);
    },
    [],
  );

  const terminerSucces = useCallback(() => {
    invalider();
    setEtat("succes");
    hapticSucces();
  }, [invalider]);

  // Polling du statut de la transaction de retrait.
  const suivreStatut = useCallback(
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
            setTransaction(t);
            if (t.statut === "reussi") {
              arreter();
              terminerSucces();
            } else if (t.statut === "echoue") {
              arreter();
              setEtat("echec");
              hapticErreur();
            } else if (Date.now() - debut > POLLING_TRANSACTION_DUREE_MAX_MS) {
              arreter();
              setEtat("timeout");
            }
          } catch {
            // Erreurs réseau transitoires ignorées.
          }
        }, POLLING_TRANSACTION_INTERVAL_MS);
      }),
    [terminerSucces],
  );

  const surCode = async (code: string) => {
    if (enCoursRef.current) return;
    enCoursRef.current = true;
    setErreurCode(null);
    try {
      const jeton = await verifierCode.mutateAsync(code);
      setFeuilleVisible(false);
      setEtat("attente");

      const res = await envoyer(jeton);
      setTransaction(res.transaction);

      // Démo : la transaction est directement réussie.
      if (res.transaction.statut === "reussi") {
        terminerSucces();
        return;
      }
      // Mode réel : on suit le statut jusqu'à confirmation.
      await suivreStatut(res.transaction.id);
    } catch (e) {
      const statut = e instanceof ErreurApi ? e.statut : undefined;
      const msg = e instanceof ErreurApi ? e.message : LIB_RETRAIT_ERREUR_DEFAUT;
      // Plafond sans KYC dépassé : ce n'est pas le code, on ferme la feuille
      // et le message du serveur dit quoi faire (vérifier son identité).
      const kycRequis = lireErreurKycRequis(e) !== null;
      if (kycRequis || (statut !== undefined && STATUTS_ERREUR_GLOBALE.includes(statut))) {
        setFeuilleVisible(false);
        setMessageEchec(msg);
        setEtat("echec");
      } else {
        // Erreur locale (code incorrect, réseau) : rester sur la feuille.
        setErreurCode(msg);
        setCleReinitCode((n) => n + 1);
      }
      hapticErreur();
    } finally {
      enCoursRef.current = false;
    }
  };

  const reinitialiser = () => {
    setEtat("formulaire");
    setTransaction(null);
    setErreurCode(null);
    setMessageEchec(null);
  };

  return {
    etat,
    transaction,
    messageEchec,
    feuilleVisible,
    ouvrirFeuille: () => setFeuilleVisible(true),
    fermerFeuille: () => setFeuilleVisible(false),
    erreurCode,
    cleReinitCode,
    verificationEnCours: verifierCode.isPending,
    surCode,
    reinitialiser,
  };
}
