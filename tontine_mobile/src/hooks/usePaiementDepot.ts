import { useRef, useState } from "react";
import { ErreurApi } from "@/api";
import type { ChoixPaiement, PaiementDemande } from "@/api/types";
import { LIB_ERREUR_NUMERO_PAIEMENT } from "@/constants/libelles";
import { chiffresLocauxSaisis, formaterTelephoneAffichage } from "@/utils/telephone";
import { useAuth } from "./useAuth";
import { useMoyenDepot } from "./useMoyensPaiement";

/**
 * Nombre de chiffres à partir duquel un numéro est envoyé. Le format exact est
 * contrôlé par le serveur : en sandbox, les numéros de test de FedaPay ont
 * 8 chiffres, quel que soit le pays.
 */
const CHIFFRES_MIN = 8;

/** Au-delà, la même saisie est considérée comme un nouveau dépôt voulu. */
const DUREE_CLE_MS = 10 * 60 * 1000;

const nouvelleCle = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(8, "0")}`;

/**
 * Moyen et numéro choisis pour payer un dépôt depuis l'application. Le numéro
 * du compte est proposé, le membre peut en mettre un autre.
 *
 * Si le pays du membre n'est pas encore chargé, `choix` est absent : le dépôt
 * passe alors par la page de paiement.
 */
export function usePaiementDepot() {
  const { membre } = useAuth();
  const { moyens, moyenChoisi, choisir, memoriser } = useMoyenDepot();
  const [saisie, setSaisie] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  // Demande dont on n'a pas eu la réponse (serveur qui se réveille, réseau
  // coupé) : elle est peut-être arrivée. Réessayer garde donc la même clé.
  const demandeRef = useRef<{ contenu: string; cle: string; creeeA: number } | null>(null);

  const pays = membre?.pays ?? null;
  const telephone = saisie ?? (membre && pays ? chiffresLocauxSaisis(membre.phone, pays) : "");
  const choix: ChoixPaiement | undefined =
    pays && moyenChoisi ? { moyenPaiementId: moyenChoisi.id, telephonePaiement: telephone } : undefined;

  return {
    pays,
    moyens,
    moyenChoisi,
    choisirMoyen: choisir,
    telephone,
    changerTelephone: (t: string) => {
      setErreur(null);
      setSaisie(pays ? chiffresLocauxSaisis(t, pays) : t);
    },
    erreur,
    /**
     * À envoyer avec le dépôt. `contenu` : ce que le membre paie (montant,
     * jours…) ; s'il change, c'est une autre demande, donc une autre clé.
     */
    preparerDemande: (contenu: unknown): PaiementDemande => {
      const texte = JSON.stringify(contenu);
      let demande = demandeRef.current;
      if (!demande || demande.contenu !== texte || Date.now() - demande.creeeA > DUREE_CLE_MS) {
        demande = { contenu: texte, cle: nouvelleCle(), creeeA: Date.now() };
        demandeRef.current = demande;
      }
      return { ...choix, cleIdempotence: demande.cle };
    },
    /** Réponse reçue : le prochain dépôt sera nouveau. Retient le moyen choisi. */
    demandeAcceptee: () => {
      demandeRef.current = null;
      memoriser();
    },
    /** Refus certain du serveur (4xx) : clé abandonnée. Sinon, elle est gardée. */
    demandeEchouee: (e: unknown) => {
      if (e instanceof ErreurApi && e.statut !== undefined && e.statut < 500) demandeRef.current = null;
    },
    /** Numéro à afficher pendant l'attente (null = page de paiement). */
    numeroAffiche: choix && pays ? formaterTelephoneAffichage(`${pays.indicatif}${telephone}`, pays) : null,
    /** Vrai si le dépôt peut partir ; sinon affiche l'erreur sous le numéro. */
    verifier: (): boolean => {
      const valide = !choix || telephone.length >= CHIFFRES_MIN;
      setErreur(valide ? null : LIB_ERREUR_NUMERO_PAIEMENT);
      return valide;
    },
  };
}
