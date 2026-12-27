import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  auth,
  cycles,
  depots,
  documentsLegaux,
  ecritures,
  epargnes,
  kyc,
  notifications,
  retraits,
  score,
  souscriptions,
  tableauBord,
  rapport,
  transactions,
} from "@/api";
import type {
  EpargneVue,
  DemandeRetraitCotisation,
  DemandeRetraitEpargne,
  DossierKyc,
  Notification,
  PaiementDemande,
  Regularite,
  VersionsAcceptees,
} from "@/api/types";
import { DELAI_SUIVI_NOTIFICATIONS_MS, NB_OPERATIONS_ACCUEIL } from "@/constants/app";
import { memoriserSouscription, souscriptionConnue } from "@/utils/souscriptionConnue";
import { useAuth } from "./useAuth";

export const clesRequetes = {
  moi: ["auth", "moi"] as const,
  pays: ["pays"] as const,
  documentsLegaux: ["documentsLegaux"] as const,
  reglesMise: ["souscription", "regles"] as const,
  souscriptionActive: ["souscription", "active"] as const,
  tableauBord: ["tableauBord"] as const,
  cycleEnCours: ["cycle", "enCours"] as const,
  prochainCycle: ["cycle", "prochain"] as const,
  monScore: ["score", "moi"] as const,
  monKyc: ["kyc", "moi"] as const,
  ecritures: ["ecritures"] as const,
  notifications: ["notifications"] as const,
  rapport: (mois: string, type: string) => ["rapport", mois, type] as const,
  transaction: (id: number) => ["transaction", id] as const,
  epargnes: ["epargnes"] as const,
  epargne: (id: number) => ["epargnes", id] as const,
  // Sous ["epargnes", id] : invalidée avec le projet après un retrait.
  // Sous ["tableauBord"] : invalidée avec le solde après un retrait.
  cyclesRetrait: ["tableauBord", "cyclesRetrait"] as const,
  apercuRetraitCotisation: (demande: DemandeRetraitCotisation) =>
    ["tableauBord", "apercuRetrait", demande.cycleId, "total" in demande ? "total" : demande.montant] as const,
  apercuRetraitEpargne: (id: number, demande: DemandeRetraitEpargne) =>
    ["epargnes", id, "apercuRetrait", "total" in demande ? "total" : demande.montant] as const,
};

// ── Lecture ────────────────────────────────────────────────────────────────

export function useTableauDeBord() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.tableauBord,
    queryFn: () => tableauBord.obtenirTableauDeBord(),
    enabled: estAuthentifie,
  });
}

export function useCycleEnCours() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.cycleEnCours,
    queryFn: () => cycles.obtenirCycleEnCours(),
    enabled: estAuthentifie,
  });
}

/** Score de fiabilité actuel du membre (calculé par le serveur). */
export function useMonScore(actif = true) {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.monScore,
    queryFn: () => score.obtenirMonScore(),
    enabled: estAuthentifie && actif,
  });
}

/**
 * État de ma vérification d'identité et plafond des retraits sans KYC.
 * Une seule vérité : à chaque réponse **reçue du serveur** (jamais depuis le
 * cache, qui peut être plus ancien), si le statut diffère de celui gardé dans
 * le membre (lu par le bandeau et les Paramètres), le membre est mis à jour.
 */
export function useMonKyc(actif = true) {
  const { estAuthentifie, membre, modifierMembreLocal } = useAuth();
  const garde = membre?.kyc;
  return useQuery({
    queryKey: clesRequetes.monKyc,
    queryFn: async () => {
      const recu = await kyc.obtenirMonKyc();
      const different =
        !garde ||
        recu.statut !== garde.statut ||
        recu.dossierId !== garde.dossierId ||
        recu.motifRefus !== garde.motifRefus ||
        recu.decideLe !== garde.decideLe;
      if (different) {
        const { statut, dossierId, motifRefus, soumisLe, decideLe } = recu;
        modifierMembreLocal({ kyc: { statut, dossierId, motifRefus, soumisLe, decideLe } });
      }
      return recu;
    },
    enabled: estAuthentifie && actif,
  });
}

/** Cycle déjà lancé qui commence plus tard (null s'il n'y en a pas). */
export function useProchainCycle() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.prochainCycle,
    queryFn: () => cycles.obtenirProchainCycle(),
    enabled: estAuthentifie,
  });
}

/** Dernières opérations (accueil). */
export function useEcritures() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.ecritures,
    queryFn: () => ecritures.listerEcritures(NB_OPERATIONS_ACCUEIL),
    enabled: estAuthentifie,
  });
}

export function useRapport(mois: string, type: "tout" | "cotisations" | "retraits") {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.rapport(mois, type),
    queryFn: () => rapport.obtenirRapport(mois, type),
    enabled: estAuthentifie && !!mois,
    // Autre filtre du même mois : la liste reste affichée pendant le chargement.
    placeholderData: (precedent, requete) => (requete?.queryKey[1] === mois ? precedent : undefined),
  });
}

export function useTransaction(id: number | null) {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.transaction(id ?? 0),
    queryFn: () => transactions.obtenirTransaction(id!),
    enabled: estAuthentifie && id !== null,
    refetchInterval: false, // le polling est géré manuellement dans les écrans
  });
}

/**
 * Notifications du membre, revérifiées toutes les DELAI_SUIVI_NOTIFICATIONS_MS
 * tant que l'app est au premier plan (jamais en arrière-plan : voir le
 * focusManager de `_layout.tsx`). Réactions aux nouvelles : useSuiviNotifications.
 */
export function useNotifications(actif = true) {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.notifications,
    queryFn: () => notifications.listerNotifications(),
    enabled: estAuthentifie && actif,
    refetchInterval: DELAI_SUIVI_NOTIFICATIONS_MS,
    refetchIntervalInBackground: false,
  });
}

/** État de la souscription active pour la redirection : "inconnu" | "oui" | "non". */
function useRequeteSouscription() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.souscriptionActive,
    queryFn: async () => {
      const souscription = await souscriptions.obtenirSouscriptionActive();
      memoriserSouscription(souscription !== null);
      return souscription;
    },
    enabled: estAuthentifie,
  });
}

/** Souscription active du membre (mise actuelle, prochaine mise demandée). */
export function useSouscriptionActive() {
  return useRequeteSouscription();
}

export function useEtatSouscription(): "inconnu" | "oui" | "non" {
  const q = useRequeteSouscription();
  // Aucune réponse reçue pour l'instant (premier chargement ou premier échec).
  // Le téléphone sait déjà qu'il a une tontine : l'accueil s'ouvre sans attendre.
  if (q.data === undefined) return souscriptionConnue() ? "oui" : "inconnu";
  // Pas de souscription connue et rechargement en cours : on attend, pour ne pas
  // renvoyer vers choisir-mise pendant le rechargement qui suit la création.
  if (q.data === null && q.isFetching) return "inconnu";
  // Souscription déjà connue : on la garde pendant les rechargements en
  // arrière-plan (sinon l'écran racine d'attente s'affichait à chaque fois).
  return q.data === null ? "non" : "oui";
}

/** État du premier chargement de la souscription, pour l'écran racine d'attente. */
export function useChargementSouscription() {
  const q = useRequeteSouscription();
  return {
    /** Vrai tant qu'aucune réponse n'a jamais été reçue. */
    jamaisRecue: q.data === undefined,
    /** Échec définitif (après les nouvelles tentatives) et pas de relance en cours. */
    enErreur: q.isError && !q.isFetching,
    relancer: () => void q.refetch(),
  };
}

// ── Invalidation ──────────────────────────────────────────────────────────

/** Invalide toutes les requêtes dépendant des données du membre (après un paiement/retrait). */
export function useInvaliderDonnees() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: clesRequetes.tableauBord });
    void qc.invalidateQueries({ queryKey: clesRequetes.cycleEnCours });
    void qc.invalidateQueries({ queryKey: clesRequetes.prochainCycle });
    void qc.invalidateQueries({ queryKey: clesRequetes.monScore });
    // Le plafond sans KYC compte les retraits récents.
    void qc.invalidateQueries({ queryKey: clesRequetes.monKyc });
    void qc.invalidateQueries({ queryKey: clesRequetes.ecritures });
    void qc.invalidateQueries({ queryKey: clesRequetes.souscriptionActive });
    void qc.invalidateQueries({ queryKey: ["rapport"] });
    void qc.invalidateQueries({ queryKey: clesRequetes.epargnes });
    void qc.invalidateQueries({ queryKey: ["groupes"] });
  };
}

// ── Mutations ──────────────────────────────────────────────────────────────

/** Les textes légaux changent rarement : gardés 1 h avant d'être redemandés. */
const DUREE_FRAICHEUR_DOCUMENTS_MS = 60 * 60 * 1000;

/** CGU et politique de confidentialité en vigueur (public, utilisable avant connexion). */
export function useDocumentsLegaux() {
  return useQuery({
    queryKey: clesRequetes.documentsLegaux,
    queryFn: () => documentsLegaux.listerDocumentsLegaux(),
    staleTime: DUREE_FRAICHEUR_DOCUMENTS_MS,
  });
}

/** Versions des textes en vigueur, à envoyer au serveur (null tant que pas chargées). */
export function versionsDesDocuments(
  liste: { type: string; version: string }[] | undefined,
): VersionsAcceptees | null {
  const cgu = liste?.find((d) => d.type === "cgu");
  const confidentialite = liste?.find((d) => d.type === "confidentialite");
  if (!cgu || !confidentialite) return null;
  return { versionCgu: cgu.version, versionConfidentialite: confidentialite.version };
}

/** Accepte les textes en vigueur (membre déjà inscrit), puis recharge le membre. */
export function useAccepterDocuments() {
  const { rafraichirMembre } = useAuth();
  return useMutation({
    mutationFn: (versions: VersionsAcceptees) => auth.accepterDocuments(versions),
    onSuccess: () => rafraichirMembre(),
  });
}

/** Envoie le dossier KYC, puis recharge l'état (écran, bandeau, Paramètres). */
export function useEnvoyerKyc() {
  const qc = useQueryClient();
  const { rafraichirMembre } = useAuth();
  return useMutation({
    mutationFn: (dossier: DossierKyc) => kyc.envoyerDossierKyc(dossier),
    onSuccess: (etat) => {
      qc.setQueryData(clesRequetes.monKyc, etat);
      void rafraichirMembre().catch(() => undefined);
    },
  });
}

/** Règles de saisie de la mise (mise minimale du serveur). */
export function useReglesMise() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.reglesMise,
    queryFn: () => souscriptions.obtenirRegles(),
    enabled: estAuthentifie,
  });
}

export function useCreerSouscription() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: (params: { miseBase: number; regularite: Regularite; dateDebut: string }) =>
      souscriptions.creerSouscription(params),
    // La création ouvre le premier cycle : on recharge TOUT (souscription, cycle,
    // tableau de bord…), sinon l'accueil garde le « pas de cycle » chargé avant.
    onSuccess: () => invalider(),
  });
}

/** Lance le cycle suivant (jour de départ choisi, mise facultative). */
export function useLancerNouveauCycle() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: (params: { dateDebut: string; miseBase?: number }) => cycles.lancerNouveauCycle(params),
    onSuccess: () => invalider(),
  });
}

export function useMarquerLue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notifications.marquerLue(id),
    // Tout de suite à l'écran ; la liste est relue ensuite.
    onMutate: (id) => {
      qc.setQueryData<Notification[]>(clesRequetes.notifications, (liste) =>
        liste?.map((n) => (n.id === id ? { ...n, lue: true } : n)),
      );
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: clesRequetes.notifications }),
  });
}

export function useVerifierPassword() {
  return useMutation({ mutationFn: (password: string) => auth.verifierPassword(password) });
}

export function useDefinirCodeRetrait() {
  const { modifierMembreLocal } = useAuth();
  return useMutation({
    mutationFn: (params: { password: string; codeRetrait: string }) => auth.definirCodeRetrait(params),
    onSuccess: () => modifierMembreLocal({ codeRetraitDefini: true }),
  });
}

export function useChangerPassword() {
  return useMutation({
    mutationFn: (params: { ancienPassword: string; nouveauPassword: string }) => auth.changerPassword(params),
  });
}

export function useDeconnecterAutresAppareils() {
  return useMutation({ mutationFn: () => auth.deconnecterAutresAppareils() });
}

export function useModifierNom() {
  const { membre, modifierMembreLocal } = useAuth();
  return useMutation({
    mutationFn: (nom: string) => {
      if (!membre) throw new Error("Membre pas encore chargé.");
      return auth.modifierNom(membre.id, nom);
    },
    // Tout de suite à l'écran ; l'ancien nom revient si le serveur refuse.
    onMutate: (nom) => {
      modifierMembreLocal({ nom });
      return { ancien: membre?.nom };
    },
    onSuccess: (nom) => modifierMembreLocal({ nom }),
    onError: (_erreur, _nom, contexte) => {
      if (contexte?.ancien !== undefined) modifierMembreLocal({ nom: contexte.ancien });
    },
  });
}

export function useVerifierCodeRetrait() {
  return useMutation({
    mutationFn: (code: string) => auth.verifierCodeRetrait(code),
  });
}

export function useLancerDepot() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: ({ jourIds, paiement }: { jourIds: number[]; paiement?: PaiementDemande }) =>
      depots.lancerDepot(jourIds, paiement),
    onSuccess: () => invalider(),
  });
}

export function useDemanderRetrait() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: (params: retraits.ParamsRetrait) => retraits.demanderRetrait(params),
    onSuccess: () => invalider(),
  });
}

// ── Hooks épargne / projet ─────────────────────────────────────────────────

export function useEpargnes() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.epargnes,
    queryFn: () => epargnes.listerEpargnes(),
    enabled: estAuthentifie,
  });
}

export function useEpargne(id: number | null) {
  const { estAuthentifie } = useAuth();
  const qc = useQueryClient();
  return useQuery({
    queryKey: clesRequetes.epargne(id ?? 0),
    queryFn: () => epargnes.obtenirEpargne(id!),
    enabled: estAuthentifie && id !== null,
    // La liste contient déjà le projet entier : affiché tout de suite, puis relu.
    placeholderData: () => qc.getQueryData<EpargneVue[]>(clesRequetes.epargnes)?.find((e) => e.id === id),
  });
}

export function useCreerEpargne() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: ({
      paiement,
      ...params
    }: {
      nom: string;
      montantInitial: number;
      objectifMontant: number;
      paiement?: PaiementDemande;
    }) => epargnes.creerEpargne(params, paiement),
    onSuccess: () => invalider(),
  });
}

export function useAjouterDepotEpargne() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: ({ id, montant, paiement }: { id: number; montant: number; paiement?: PaiementDemande }) =>
      epargnes.ajouterDepotEpargne(id, montant, paiement),
    onSuccess: () => invalider(),
  });
}

export function useModifierEpargne() {
  const invalider = useInvaliderDonnees();
  const qc = useQueryClient();
  /** Change seulement le nom affiché (liste et détail), jamais un montant. */
  const renommer = (id: number, nom: string) => {
    const changer = (e: EpargneVue): EpargneVue => (e.id === id ? { ...e, nom } : e);
    qc.setQueryData<EpargneVue[]>(clesRequetes.epargnes, (liste) => liste?.map(changer));
    qc.setQueryData<EpargneVue>(clesRequetes.epargne(id), (e) => e && changer(e));
  };
  return useMutation({
    mutationFn: ({
      id,
      params,
    }: {
      id: number;
      params: { nom?: string; objectifMontant?: number };
    }) => epargnes.modifierEpargne(id, params),
    onMutate: async ({ id, params }) => {
      if (params.nom === undefined) return undefined;
      // Une lecture déjà partie remettrait l'ancien nom.
      await qc.cancelQueries({ queryKey: clesRequetes.epargnes });
      const ancien =
        qc.getQueryData<EpargneVue>(clesRequetes.epargne(id))?.nom ??
        qc.getQueryData<EpargneVue[]>(clesRequetes.epargnes)?.find((e) => e.id === id)?.nom;
      renommer(id, params.nom);
      return { ancien };
    },
    onError: (_erreur, { id }, contexte) => {
      if (contexte?.ancien !== undefined) renommer(id, contexte.ancien);
    },
    onSettled: () => invalider(),
  });
}

/** Aperçu serveur d'un retrait de projet. `demande` null = pas de requête. */
export function useApercuRetraitEpargne(id: number, demande: DemandeRetraitEpargne | null) {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: demande
      ? clesRequetes.apercuRetraitEpargne(id, demande)
      : (["epargnes", id, "apercuRetrait", "aucun"] as const),
    queryFn: () => epargnes.apercuRetraitEpargne(id, demande!),
    enabled: estAuthentifie && demande !== null,
    // Pas de nouvel essai sur un 422 (montant invalide) : l'erreur est affichée.
    retry: false,
  });
}

export function useRetirerEpargne() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: ({
      id,
      demande,
      jetonRetrait,
      moyenPaiementId,
    }: {
      id: number;
      demande: DemandeRetraitEpargne;
      jetonRetrait: string;
      moyenPaiementId?: number;
    }) => epargnes.retirerEpargne(id, demande, jetonRetrait, moyenPaiementId),
    onSuccess: () => invalider(),
  });
}

/** Cycles où il reste de l'argent (écran Retirer). */
export function useCyclesRetrait() {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: clesRequetes.cyclesRetrait,
    queryFn: () => retraits.cyclesRetirables(),
    enabled: estAuthentifie,
  });
}

/** Aperçu serveur d'un retrait de cotisation. `demande` null = pas de requête. */
export function useApercuRetraitCotisation(demande: DemandeRetraitCotisation | null) {
  const { estAuthentifie } = useAuth();
  return useQuery({
    queryKey: demande
      ? clesRequetes.apercuRetraitCotisation(demande)
      : (["tableauBord", "apercuRetrait", "aucun"] as const),
    queryFn: () => retraits.apercuRetrait(demande!),
    enabled: estAuthentifie && demande !== null,
    retry: false,
  });
}
