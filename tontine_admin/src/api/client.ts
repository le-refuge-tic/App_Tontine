/**
 * Appels au serveur. Le jeton d'accès reste en mémoire (perdu au rechargement,
 * puis redemandé grâce au cookie httpOnly) : rien n'est écrit dans le navigateur.
 */
const BASE = "/api/v1";
const VERROU_SESSION = "session-admin";

let jetonAcces: string | null = null;
let renouvellementEnCours: Promise<boolean> | null = null;
let surSessionPerdue: () => void = () => {};

export class ErreurApi extends Error {
  readonly statut: number;
  constructor(statut: number, message: string) {
    super(message);
    this.statut = statut;
  }
}

export function definirJetonAcces(jeton: string | null): void {
  jetonAcces = jeton;
}

/** Appelé quand le serveur refuse de prolonger la session. */
export function ecouterSessionPerdue(action: () => void): void {
  surSessionPerdue = action;
}

async function appeler(chemin: string, init: RequestInit = {}): Promise<Response> {
  const entetes = new Headers(init.headers);
  if (init.body) entetes.set("Content-Type", "application/json");
  if (jetonAcces) entetes.set("Authorization", `Bearer ${jetonAcces}`);
  try {
    return await fetch(BASE + chemin, { ...init, headers: entetes, credentials: "same-origin" });
  } catch {
    throw new ErreurApi(0, "Serveur injoignable. Vérifiez la connexion, puis réessayez.");
  }
}

async function lireErreur(reponse: Response): Promise<ErreurApi> {
  if (reponse.status === 429) {
    return new ErreurApi(429, "Trop de demandes. Patientez une minute, puis réessayez.");
  }
  const corps = (await reponse.json().catch(() => null)) as {
    message?: string | string[];
  } | null;
  const message = Array.isArray(corps?.message) ? corps.message.join(" ") : corps?.message;
  // 503 : service indisponible avec une raison claire (ex. stockage des photos pas configuré).
  if (reponse.status >= 500 && !(reponse.status === 503 && message)) {
    return new ErreurApi(
      reponse.status,
      "Le serveur ne répond pas correctement. Réessayez dans un instant.",
    );
  }
  return new ErreurApi(reponse.status, message ?? `Erreur ${reponse.status}.`);
}

async function lire<T>(reponse: Response): Promise<T> {
  if (!reponse.ok) throw await lireErreur(reponse);
  const texte = await reponse.text();
  return (texte ? JSON.parse(texte) : null) as T;
}

/**
 * Le jeton du cookie ne sert qu'une fois : le présenter deux fois ferme toutes
 * les sessions (protection contre le vol). Donc un seul renouvellement à la
 * fois, même entre plusieurs onglets.
 */
async function avecVerrou<T>(action: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return (await navigator.locks.request(VERROU_SESSION, action)) as T;
  }
  return action();
}

/** Vrai si la session est prolongée, faux si elle est fermée. Erreur si le serveur ne répond pas. */
export function renouvelerSession(): Promise<boolean> {
  renouvellementEnCours ??= avecVerrou(async () => {
    const reponse = await appeler("/admin/auth/rafraichir", { method: "POST" });
    if (reponse.status === 401) {
      definirJetonAcces(null);
      return false;
    }
    const { accessToken } = await lire<{ accessToken: string }>(reponse);
    definirJetonAcces(accessToken);
    return true;
  }).finally(() => {
    renouvellementEnCours = null;
  });
  return renouvellementEnCours;
}

/** Jeton expiré : la session est prolongée, puis la requête rejouée une fois. */
async function appelerConnecte(chemin: string, init?: RequestInit): Promise<Response> {
  const reponse = await appeler(chemin, init);
  if (reponse.status !== 401) return reponse;
  if (!(await renouvelerSession())) {
    surSessionPerdue();
    throw new ErreurApi(401, "Session terminée. Reconnectez-vous.");
  }
  return appeler(chemin, init);
}

/** Requête authentifiée, réponse JSON. */
export async function requete<T>(chemin: string, init?: RequestInit): Promise<T> {
  return lire<T>(await appelerConnecte(chemin, init));
}

/** Requête authentifiée, réponse en fichier (photo d'identité, export). Rien n'est écrit dans le navigateur. */
export async function requeteFichier(chemin: string, init?: RequestInit): Promise<Blob> {
  const reponse = await appelerConnecte(chemin, init);
  if (!reponse.ok) throw await lireErreur(reponse);
  return reponse.blob();
}

/** Requête sans session (connexion, déconnexion, liste des pays). */
export async function requetePublique<T>(chemin: string, init?: RequestInit): Promise<T> {
  return lire<T>(await appeler(chemin, init));
}

/** `{ page: 2, statut: "" }` → `?page=2` (les valeurs vides sont retirées). */
export function parametres(valeurs: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(valeurs)) {
    if (valeur !== undefined && valeur !== "") p.set(cle, String(valeur));
  }
  const texte = p.toString();
  return texte ? `?${texte}` : "";
}
