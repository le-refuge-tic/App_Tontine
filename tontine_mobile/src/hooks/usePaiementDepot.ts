import { useState } from "react";
import type { ChoixPaiement } from "@/api/types";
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
    /** À envoyer avec le dépôt. */
    choix,
    /** Numéro à afficher pendant l'attente (null = page de paiement). */
    numeroAffiche: choix && pays ? formaterTelephoneAffichage(`${pays.indicatif}${telephone}`, pays) : null,
    /** Vrai si le dépôt peut partir ; sinon affiche l'erreur sous le numéro. */
    verifier: (): boolean => {
      const valide = !choix || telephone.length >= CHIFFRES_MIN;
      setErreur(valide ? null : LIB_ERREUR_NUMERO_PAIEMENT);
      return valide;
    },
    /** Retient le moyen pour la prochaine fois. */
    memoriser,
  };
}
