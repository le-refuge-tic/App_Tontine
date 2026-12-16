import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parametres, requete } from "./client";
import type {
  ActionAdmin,
  FicheMembre,
  LigneRevenu,
  Membre,
  PageResultat,
  Parametre,
  Pays,
  Revenus,
  ScoreMembre,
  StatutMembre,
  TableauDeBord,
  Transaction,
} from "./types";

export const LIMITE_PAGE = 20;

export type Filtres = Record<string, string | number | undefined>;

export const usePays = () =>
  useQuery({
    queryKey: ["pays"],
    queryFn: () => requete<Pays[]>("/admin/pays"),
    staleTime: Infinity,
  });

export const useTableauDeBord = () =>
  useQuery({
    queryKey: ["tableau-de-bord"],
    queryFn: () => requete<TableauDeBord>("/admin/tableau-de-bord"),
  });

export const useMembres = (filtres: Filtres) =>
  useQuery({
    queryKey: ["membres", filtres],
    queryFn: () =>
      requete<PageResultat<Membre>>(
        `/admin/membres${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useFicheMembre = (id: number) =>
  useQuery({
    queryKey: ["membre", id, "fiche"],
    queryFn: () => requete<FicheMembre>(`/admin/membres/${id}`),
  });

export const useScoreMembre = (id: number) =>
  useQuery({
    queryKey: ["membre", id, "score"],
    queryFn: () => requete<ScoreMembre>(`/admin/membres/${id}/score`),
  });

export const useTransactions = (filtres: Filtres) =>
  useQuery({
    queryKey: ["transactions", filtres],
    queryFn: () =>
      requete<PageResultat<Transaction>>(
        `/admin/transactions${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useActions = (filtres: Filtres) =>
  useQuery({
    queryKey: ["actions", filtres],
    queryFn: () =>
      requete<PageResultat<ActionAdmin>>(
        `/admin/actions${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useRevenus = (periode: Filtres) =>
  useQuery({
    queryKey: ["revenus", periode],
    queryFn: () => requete<Revenus>(`/admin/revenus${parametres(periode)}`),
    placeholderData: keepPreviousData,
  });

export const useDetailRevenus = (filtres: Filtres) =>
  useQuery({
    queryKey: ["revenus", "detail", filtres],
    queryFn: () =>
      requete<PageResultat<LigneRevenu>>(
        `/admin/revenus/detail${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
      ),
    placeholderData: keepPreviousData,
  });

export const useParametres = () =>
  useQuery({
    queryKey: ["parametres"],
    queryFn: () => requete<Parametre[]>("/parametres-systeme"),
  });

export const useModifierParametre = (cle: string) => {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (valeur: string) =>
      requete<unknown>(`/parametres-systeme/${encodeURIComponent(cle)}`, {
        method: "PATCH",
        body: JSON.stringify({ valeur }),
      }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["actions"] });
      // Attendu : la fenêtre se ferme sur une liste déjà à jour.
      return cache.invalidateQueries({ queryKey: ["parametres"] });
    },
  });
};

/** Action sur un membre : sa fiche, les listes et le journal sont relus ensuite. */
function useActionMembre<V, R>(action: (valeur: V) => Promise<R>) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: action,
    // Les écrans se mettent à jour en arrière-plan : la fenêtre n'attend pas.
    onSuccess: () => {
      for (const cle of ["membre", "membres", "actions", "tableau-de-bord"]) {
        void cache.invalidateQueries({ queryKey: [cle] });
      }
    },
  });
}

export const useDebloquer = (id: number) =>
  useActionMembre(() =>
    requete<{ message: string }>(`/admin/membres/${id}/debloquer`, { method: "POST" }),
  );

export const useReinitialiserMotDePasse = (id: number) =>
  useActionMembre(() =>
    requete<{ motDePasseTemporaire: string }>(`/admin/membres/${id}/reinitialiser-mot-de-passe`, {
      method: "POST",
    }),
  );

export const useReinitialiserCode = (id: number) =>
  useActionMembre(() =>
    requete<{ message: string }>(`/admin/membres/${id}/reinitialiser-code-retrait`, {
      method: "POST",
    }),
  );

export const useChangerStatut = (id: number) =>
  useActionMembre((corps: { statut: StatutMembre; motif?: string }) =>
    requete<{ statut: StatutMembre }>(`/admin/membres/${id}/statut`, {
      method: "PATCH",
      body: JSON.stringify(corps),
    }),
  );
