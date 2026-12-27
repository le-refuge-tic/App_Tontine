import { AppState } from "react-native";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { ecrireFichierCache, effacerFichierCache, lireFichierCache } from "./fichierCache";

/**
 * Dernières données vues, gardées sur le téléphone : l'app s'ouvre dessus, puis
 * le serveur les remplace (elles sont toujours redemandées).
 *
 * AUCUN SOLDE ici (décision de Pédro, 26/12/2026) : seules les clés de cette
 * liste sont gardées. Ne jamais y ajouter le tableau de bord, les cycles à
 * retirer, les projets, le détail d'un groupe, le rapport, les opérations, les
 * notifications (leurs textes citent des montants) ni le KYC.
 */
const CLES_GARDEES = new Set(
  [
    ["cycle", "enCours"],
    ["cycle", "prochain"],
    ["souscription", "active"],
    ["souscription", "regles"],
    ["score", "moi"],
    ["groupes", "liste"],
    ["groupes", "regles"],
  ].map((cle) => JSON.stringify(cle)),
);

/** À augmenter si la forme d'une donnée gardée change : l'ancien fichier est ignoré. */
const VERSION = 1;
const AGE_MAX_MS = 7 * 24 * 60 * 60 * 1000;
/** Plusieurs réponses arrivent ensemble : une seule écriture. */
const DELAI_ECRITURE_MS = 1_500;

interface Entree {
  cle: QueryKey;
  donnees: unknown;
  recueLe: number;
}

export const estGardee = (cle: QueryKey): boolean => CLES_GARDEES.has(JSON.stringify(cle));

/** Remet les données gardées dans le cache, avec leur vraie date de réception. */
export async function restaurerCache(client: QueryClient): Promise<void> {
  const texte = await lireFichierCache();
  if (!texte) return;
  try {
    const contenu = JSON.parse(texte) as { version: number; entrees: Entree[] };
    if (contenu.version !== VERSION) return effacerFichierCache();
    const maintenant = Date.now();
    for (const { cle, donnees, recueLe } of contenu.entrees) {
      const age = maintenant - recueLe;
      // Âge négatif : l'heure du téléphone a été changée.
      if (!estGardee(cle) || age < 0 || age > AGE_MAX_MS) continue;
      if (client.getQueryData(cle) !== undefined) continue;
      client.setQueryData(cle, donnees, { updatedAt: recueLe });
    }
  } catch {
    effacerFichierCache();
  }
}

function enregistrer(client: QueryClient): void {
  const entrees: Entree[] = client
    .getQueryCache()
    .getAll()
    // Une absence (« pas de tontine ») n'est pas gardée : le serveur la redira.
    .filter((q) => estGardee(q.queryKey) && q.state.data !== undefined && q.state.data !== null)
    .map((q) => ({ cle: q.queryKey, donnees: q.state.data, recueLe: q.state.dataUpdatedAt }));
  // Cache vide = déconnexion : ne rien réécrire.
  if (entrees.length > 0) ecrireFichierCache(JSON.stringify({ version: VERSION, entrees }));
}

/** Enregistre après chaque réponse du serveur. Renvoie la fonction qui arrête. */
export function suivreCache(client: QueryClient): () => void {
  let minuteur: ReturnType<typeof setTimeout> | null = null;
  const ecrire = () => {
    if (minuteur) clearTimeout(minuteur);
    minuteur = null;
    enregistrer(client);
  };
  const arreterSuivi = client.getQueryCache().subscribe((evenement) => {
    if (evenement.type !== "updated" || evenement.action.type !== "success") return;
    if (!estGardee(evenement.query.queryKey)) return;
    minuteur ??= setTimeout(ecrire, DELAI_ECRITURE_MS);
  });
  // L'app est quittée juste après une réponse : écrire tout de suite.
  const abonnement = AppState.addEventListener("change", (etat) => {
    if (etat !== "active" && minuteur) ecrire();
  });
  return () => {
    arreterSuivi();
    abonnement.remove();
    if (minuteur) clearTimeout(minuteur);
  };
}

/** Changement de compte ou déconnexion : rien de l'ancien membre ne reste. */
export function oublierCache(client: QueryClient): void {
  client.clear();
  effacerFichierCache();
}
