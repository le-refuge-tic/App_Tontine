import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { groupes } from "@/api";
import type { DetailGroupe, NouveauGroupe } from "@/api/types";
import { useAuth } from "./useAuth";

/** Groupe en formation : les autres entrent ou acceptent l'ordre pendant qu'on regarde. */
const DELAI_SUIVI_FORMATION_MS = 20_000;

const cles = {
  tous: ["groupes"] as const,
  liste: ["groupes", "liste"] as const,
  regles: ["groupes", "regles"] as const,
  detail: (id: number) => ["groupes", "detail", id] as const,
  apercu: (g: NouveauGroupe | null) => ["groupes", "apercu", g] as const,
};

export function useMesGroupes() {
  const { estAuthentifie } = useAuth();
  return useQuery({ queryKey: cles.liste, queryFn: groupes.listerGroupes, enabled: estAuthentifie });
}

export function useReglesGroupes(actif = true) {
  return useQuery({ queryKey: cles.regles, queryFn: groupes.obtenirRegles, enabled: actif });
}

export function useGroupe(id: number) {
  return useQuery({
    queryKey: cles.detail(id),
    queryFn: () => groupes.obtenirGroupe(id),
    enabled: Number.isInteger(id),
    refetchInterval: (q) => (q.state.data?.statut === "en_formation" ? DELAI_SUIVI_FORMATION_MS : false),
  });
}

/** Montants calculés par le serveur avant la création. */
export function useApercuGroupe(groupe: NouveauGroupe | null) {
  return useQuery({
    queryKey: cles.apercu(groupe),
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
      qc.setQueryData(cles.detail(groupe.id), groupe);
      void qc.invalidateQueries({ queryKey: cles.liste });
    },
    onError: () => void qc.invalidateQueries({ queryKey: cles.tous }),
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
export const useAccepterOrdre = (id: number) => useActionGroupe((ordre: number[]) => groupes.accepterOrdre(id, ordre));
export const useLancerGroupe = (id: number) =>
  useActionGroupe((dateDepart: string | undefined) => groupes.lancerGroupe(id, dateDepart));
export const useAnnulerGroupe = (id: number) => useActionGroupe((_: void) => groupes.annulerGroupe(id));

export function useQuitterGroupe(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => groupes.quitterGroupe(id),
    // Pas le détail : je n'y ai plus accès (404).
    onSuccess: () => void qc.invalidateQueries({ queryKey: cles.liste }),
  });
}
