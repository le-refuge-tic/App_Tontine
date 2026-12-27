import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { groupes } from "@/api";
import type { ChoixTours, DemandeRetraitEpargne, DetailGroupe, NouveauGroupe, PaiementDemande } from "@/api/types";
import { useAuth } from "./useAuth";
import { useInvaliderDonnees } from "./useRequetes";

/** Groupe en formation : les autres entrent ou acceptent l'ordre pendant qu'on regarde. */
const DELAI_SUIVI_FORMATION_MS = 20_000;

export const clesGroupes = {
  tous: ["groupes"] as const,
  liste: ["groupes", "liste"] as const,
  // Sous `liste` : relu avec elle après chaque action.
  aFaire: ["groupes", "liste", "aFaire"] as const,
  regles: ["groupes", "regles"] as const,
  detail: (id: number) => ["groupes", "detail", id] as const,
  apercuVersement: (id: number, choix: ChoixTours) => ["groupes", "apercuVersement", id, choix] as const,
  apercuRetrait: (id: number, demande: DemandeRetraitEpargne | null) =>
    ["groupes", "apercuRetrait", id, demande] as const,
  apercu: (g: NouveauGroupe | null) => ["groupes", "apercu", g] as const,
};

export function useMesGroupes() {
  const { estAuthentifie } = useAuth();
  return useQuery({ queryKey: clesGroupes.liste, queryFn: groupes.listerGroupes, enabled: estAuthentifie });
}

/** Accueil : groupes où j'ai un retard, un tour proche ou de l'argent à retirer. */
export function useGroupesAFaire(actif: boolean) {
  return useQuery({ queryKey: clesGroupes.aFaire, queryFn: groupes.listerAFaire, enabled: actif });
}

/** Total à payer, frais compris, calculé par le serveur. */
export function useApercuVersement(id: number, choix: ChoixTours, actif: boolean) {
  return useQuery({
    queryKey: clesGroupes.apercuVersement(id, choix),
    queryFn: () => groupes.apercuVersement(id, choix),
    enabled: actif && choix.tours.length > 0,
    retry: false,
  });
}

export function usePayerGroupe() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: (p: { id: number; choix: ChoixTours; paiement: PaiementDemande }) =>
      groupes.payerTours(p.id, p.choix, p.paiement),
    // Même refusé : le groupe a sûrement changé entre-temps.
    onSettled: () => invalider(),
  });
}

export function useApercuRetraitGroupe(id: number, demande: DemandeRetraitEpargne | null) {
  return useQuery({
    queryKey: clesGroupes.apercuRetrait(id, demande),
    queryFn: () => groupes.apercuRetraitGroupe(id, demande!),
    enabled: demande !== null,
    retry: false,
  });
}

export function useRetirerDuGroupe() {
  const invalider = useInvaliderDonnees();
  return useMutation({
    mutationFn: (p: {
      id: number;
      demande: DemandeRetraitEpargne;
      jetonRetrait: string;
      moyenPaiementId?: number;
    }) => groupes.retirerDuGroupe(p.id, p.demande, p.jetonRetrait, p.moyenPaiementId),
    onSuccess: () => invalider(),
  });
}

export function useReglesGroupes(actif = true) {
  return useQuery({ queryKey: clesGroupes.regles, queryFn: groupes.obtenirRegles, enabled: actif });
}

export function useGroupe(id: number) {
  return useQuery({
    queryKey: clesGroupes.detail(id),
    queryFn: () => groupes.obtenirGroupe(id),
    enabled: Number.isInteger(id),
    refetchInterval: (q) => (q.state.data?.statut === "en_formation" ? DELAI_SUIVI_FORMATION_MS : false),
  });
}

/** À l'appui du doigt sur une carte : le détail se charge avant que l'écran s'ouvre. */
export function usePrechargerGroupe() {
  const qc = useQueryClient();
  return (id: number) =>
    void qc.prefetchQuery({ queryKey: clesGroupes.detail(id), queryFn: () => groupes.obtenirGroupe(id) });
}

/** Montants calculés par le serveur avant la création. */
export function useApercuGroupe(groupe: NouveauGroupe | null) {
  return useQuery({
    queryKey: clesGroupes.apercu(groupe),
    queryFn: () => groupes.apercuGroupe(groupe!),
    enabled: groupe !== null,
  });
}

export function useVoirInvitation() {
  return useMutation({ mutationFn: groupes.voirInvitation });
}

/**
 * Action qui renvoie le groupe à jour : il s'affiche sans nouvelle requête.
 * En cas d'échec, tout est relu : le groupe a sûrement changé entre-temps.
 */
function useActionGroupe<P>(action: (params: P) => Promise<DetailGroupe>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (groupe) => {
      qc.setQueryData(clesGroupes.detail(groupe.id), groupe);
      void qc.invalidateQueries({ queryKey: clesGroupes.liste });
    },
    onError: () => void qc.invalidateQueries({ queryKey: clesGroupes.tous }),
  });
}

export const useCreerGroupe = () =>
  useActionGroupe((p: { groupe: NouveauGroupe; versionRegles: string }) =>
    groupes.creerGroupe(p.groupe, p.versionRegles),
  );
export const useRejoindreGroupe = () => useActionGroupe(groupes.rejoindreGroupe);
export const useRetirerMembre = (id: number) =>
  useActionGroupe((membreId: number) => groupes.retirerMembre(id, membreId));
export const useProposerOrdre = (id: number) => useActionGroupe((ordre: number[]) => groupes.proposerOrdre(id, ordre));

/** Mon accord s'affiche tout de suite ; il est retiré si le serveur refuse. */
export function useAccepterOrdre(id: number) {
  const qc = useQueryClient();
  const { membre } = useAuth();
  const marquer = (ordreAccepte: boolean) =>
    qc.setQueryData<DetailGroupe>(clesGroupes.detail(id), (g) =>
      g && {
        ...g,
        membres: g.membres.map((m) => (m.membreId === membre?.id ? { ...m, ordreAccepte } : m)),
      },
    );
  return useMutation({
    mutationFn: (ordre: number[]) => groupes.accepterOrdre(id, ordre),
    onMutate: async () => {
      // Une lecture déjà partie effacerait l'accord affiché.
      await qc.cancelQueries({ queryKey: clesGroupes.detail(id) });
      marquer(true);
    },
    onSuccess: (groupe) => {
      qc.setQueryData(clesGroupes.detail(id), groupe);
      void qc.invalidateQueries({ queryKey: clesGroupes.liste });
    },
    onError: () => {
      marquer(false);
      void qc.invalidateQueries({ queryKey: clesGroupes.tous });
    },
  });
}

export const useLancerGroupe = (id: number) =>
  useActionGroupe((dateDepart: string | undefined) => groupes.lancerGroupe(id, dateDepart));
export const useAnnulerGroupe = (id: number) => useActionGroupe((_: void) => groupes.annulerGroupe(id));

export function useQuitterGroupe(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => groupes.quitterGroupe(id),
    // Pas le détail : je n'y ai plus accès (404).
    onSuccess: () => void qc.invalidateQueries({ queryKey: clesGroupes.liste }),
  });
}
