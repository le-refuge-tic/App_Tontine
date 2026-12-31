import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { parametres, requete, requeteFichier } from "./client";
import { nettoyerRecherche } from "../utils/recherche";
import { nomExport, telecharger } from "../utils/telechargement";
import type {
  Activite,
  ATraiter,
  DetailDossierKyc,
  DetailGroupe,
  ResumeGroupe,
  ResumeDossierKyc,
  TypePhotoKyc,
  ActionAdmin,
  FicheMembre,
  LigneRevenu,
  Membre,
  MembreListe,
  PageResultat,
  Parametre,
  Pays,
  Revenus,
  ScoreMembre,
  StatutMembre,
  TableauDeBord,
  TotauxDevise,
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

/** Aussi pour la pastille du menu. Pas de relecture par minuterie : elle garderait la session ouverte sans fin. */
export const useATraiter = () =>
  useQuery({
    queryKey: ["a-traiter"],
    queryFn: () => requete<ATraiter>("/admin/a-traiter"),
  });

export const useActivite = () =>
  useQuery({
    queryKey: ["activite"],
    queryFn: () => requete<Activite>("/admin/activite"),
  });

export const useMembres = (filtres: Filtres) =>
  useQuery({
    queryKey: ["membres", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<MembreListe>>(
        `/admin/membres${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

const optionsFicheMembre = (id: number) =>
  queryOptions({
    queryKey: ["membre", id, "fiche"],
    queryFn: () => requete<FicheMembre>(`/admin/membres/${id}`),
  });

export const useFicheMembre = (id: number) => useQuery(optionsFicheMembre(id));

export const useScoreMembre = (id: number) =>
  useQuery({
    queryKey: ["membre", id, "score"],
    queryFn: () => requete<ScoreMembre>(`/admin/membres/${id}/score`),
  });

export const useTransactions = (filtres: Filtres) =>
  useQuery({
    queryKey: ["transactions", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<Transaction>>(
        `/admin/transactions${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

export const useTotauxTransactions = (filtres: Filtres) =>
  useQuery({
    queryKey: ["transactions", "totaux", filtres],
    queryFn: ({ signal }) =>
      requete<TotauxDevise[]>(`/admin/transactions/totaux${parametres(filtres)}`, { signal }),
    placeholderData: keepPreviousData,
  });

/** Demande la liste filtrée en CSV, puis l'enregistre sur l'ordinateur. */
export const useExporter = (liste: "transactions" | "membres") => {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (filtres: Filtres) => {
      const remplis = Object.entries(filtres).filter(([, v]) => v !== undefined && v !== "");
      const fichier = await requeteFichier(`/admin/${liste}/export`, {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(remplis)),
      });
      telecharger(fichier, nomExport(liste));
    },
    onSuccess: () => void cache.invalidateQueries({ queryKey: ["actions"] }),
  });
};

export const useActions = (filtres: Filtres) =>
  useQuery({
    queryKey: ["actions", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<ActionAdmin>>(
        `/admin/actions${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

export const useRevenus = (periode: Filtres) =>
  useQuery({
    queryKey: ["revenus", periode],
    queryFn: ({ signal }) => requete<Revenus>(`/admin/revenus${parametres(periode)}`, { signal }),
    placeholderData: keepPreviousData,
  });

export const useDetailRevenus = (filtres: Filtres) =>
  useQuery({
    queryKey: ["revenus", "detail", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<LigneRevenu>>(
        `/admin/revenus/detail${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

/** Le pays est relu avant de fermer la fenêtre : la page montre déjà le nouvel état. */
function useModificationPays<V>(chemin: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: V) =>
      requete<unknown>(chemin, { method: "PATCH", body: JSON.stringify(corps) }),
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: ["actions"] });
      // La liste de l'écran de connexion suit aussi.
      void cache.invalidateQueries({ queryKey: ["pays-publics"] });
      return cache.invalidateQueries({ queryKey: ["pays"] });
    },
  });
}

export const useModifierPays = (code: string) =>
  useModificationPays<{ actif: boolean }>(`/admin/pays/${code}`);

export const useModifierMoyen = (id: number) =>
  useModificationPays<Partial<Record<"actif" | "collecte" | "retrait", boolean>>>(
    `/admin/pays/moyens-paiement/${id}`,
  );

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
      for (const cle of ["membre", "membres", "actions", "tableau-de-bord", "a-traiter"]) {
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

// ─── Vérification d'identité (KYC) ──────────────────────────────────────────

export const useDossiersKyc = (filtres: Filtres) =>
  useQuery({
    queryKey: ["kyc", "liste", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<ResumeDossierKyc>>(
        `/admin/kyc${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

export const useDossierKyc = (id: number) =>
  useQuery({
    queryKey: ["kyc", "dossier", id],
    queryFn: () => requete<DetailDossierKyc>(`/admin/kyc/${id}`),
  });

/**
 * Photo d'un dossier. Chaque lecture est inscrite au journal du serveur : la
 * photo n'est pas relue tant qu'elle est en mémoire, et sa clé ne commence
 * pas par « kyc » pour ne pas être relue après une décision.
 */
export const usePhotoKyc = (id: number, type: TypePhotoKyc) =>
  useQuery({
    queryKey: ["photo-kyc", id, type],
    queryFn: async () => enImageIntegree(await requeteFichier(`/admin/kyc/${id}/photos/${type}`)),
    staleTime: Infinity,
    retry: false,
  });

/** Photo → « data:image/… » : rien à libérer ensuite, effacée avec le cache. */
function enImageIntegree(fichier: Blob): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resoudre(lecteur.result as string);
    lecteur.onerror = () => rejeter(new Error("Photo illisible."));
    lecteur.readAsDataURL(fichier);
  });
}

function useDecisionKyc<V>(action: (valeur: V) => Promise<DetailDossierKyc>) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      for (const cle of ["kyc", "membre", "actions", "a-traiter"]) {
        void cache.invalidateQueries({ queryKey: [cle] });
      }
    },
  });
}

export const useValiderKyc = (id: number) =>
  useDecisionKyc(() =>
    requete<DetailDossierKyc>(`/admin/kyc/${id}/valider`, { method: "POST" }),
  );

export const useRefuserKyc = (id: number) =>
  useDecisionKyc((motif: string) =>
    requete<DetailDossierKyc>(`/admin/kyc/${id}/refuser`, {
      method: "POST",
      body: JSON.stringify({ motif }),
    }),
  );

// ─── Tontines de groupe (consultation) ──────────────────────────────────────

export const useGroupes = (filtres: Filtres) =>
  useQuery({
    queryKey: ["groupes", "liste", filtres],
    queryFn: ({ signal }) =>
      requete<PageResultat<ResumeGroupe>>(
        `/admin/groupes${parametres({ limite: LIMITE_PAGE, ...filtres })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });

const optionsGroupe = (id: number) =>
  queryOptions({
    queryKey: ["groupes", "detail", id],
    queryFn: () => requete<DetailGroupe>(`/admin/groupes/${id}`),
  });

export const useGroupe = (id: number) => useQuery(optionsGroupe(id));

// ─── Recherche rapide (Ctrl K) ──────────────────────────────────────────────

const LIMITE_RAPIDE = 5;

/** Premiers membres et groupes qui correspondent. Anciens résultats gardés pendant la frappe. */
export function useRechercheRapide(texte: string, active: boolean) {
  const membres = useQuery({
    queryKey: ["membres", "rapide", texte],
    queryFn: ({ signal }) =>
      requete<PageResultat<Membre>>(
        `/admin/membres${parametres({ limite: LIMITE_RAPIDE, recherche: nettoyerRecherche(texte) })}`,
        { signal },
      ),
    enabled: active,
    placeholderData: keepPreviousData,
  });
  const groupes = useQuery({
    queryKey: ["groupes", "liste", "rapide", texte],
    queryFn: ({ signal }) =>
      requete<PageResultat<ResumeGroupe>>(
        `/admin/groupes${parametres({ limite: LIMITE_RAPIDE, recherche: texte })}`,
        { signal },
      ),
    enabled: active,
    placeholderData: keepPreviousData,
  });
  return { membres, groupes };
}

// ─── Préchargement au survol ────────────────────────────────────────────────

/** Une souris qui traverse la liste ne charge pas toutes les lignes. */
const DELAI_SURVOL_MS = 80;

/** À poser sur une ligne ou un lien : la fiche se charge avant le clic. */
function usePrechargement(charger: (cache: QueryClient, id: number) => void) {
  const cache = useQueryClient();
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  return (id: number) => ({
    onPointerEnter: () => {
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => charger(cache, id), DELAI_SURVOL_MS);
    },
    onPointerLeave: () => clearTimeout(minuteur.current),
  });
}

export const usePrechargerMembre = () =>
  usePrechargement((cache, id) => void cache.prefetchQuery(optionsFicheMembre(id)));

export const usePrechargerGroupe = () =>
  usePrechargement((cache, id) => void cache.prefetchQuery(optionsGroupe(id)));
