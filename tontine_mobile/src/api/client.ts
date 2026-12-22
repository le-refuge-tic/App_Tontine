import { API_URL } from "@/constants/env";
import {
  DELAI_AVANT_REVEIL_MS,
  DELAI_ENTRE_ESSAIS_REVEIL_MS,
  DELAI_REVEIL_MAX_MS,
  DELAI_TIMEOUT_REQUETE_MS,
} from "@/constants/app";
import { LIB_ERREUR_SERVEUR_INJOIGNABLE, LIB_ERREUR_SERVEUR_REVEIL } from "@/constants/libelles";
import { debutAttenteLongue, reponseRecue } from "./etatServeur";
import { getAccessToken, getRefreshToken, setJetons, effacerJetons } from "./jetons";

// Garde URL : lève une erreur claire si la variable n'est pas configurée.
if (!API_URL || API_URL.includes("IP_DU_PC")) {
  console.warn(
    "[API] EXPO_PUBLIC_API_URL est vide ou contient « IP_DU_PC ». " +
      "Remplacez-la par l'adresse IP réelle du serveur dans .env (ex. http://192.168.1.42:3000/api/v1).",
  );
}

/**
 * Erreur normalisée : message en français (du serveur ou par défaut), statut
 * HTTP éventuel, et corps de la réponse quand le serveur en donne un (ex.
 * `code: "KYC_REQUIS"` et les chiffres du plafond).
 */
export class ErreurApi extends Error {
  constructor(
    message: string,
    public statut?: number,
    public corps?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ErreurApi";
  }

  /** Code d'erreur métier envoyé par le serveur (ex. « KYC_REQUIS »). */
  get code(): string | undefined {
    const c = this.corps?.code;
    return typeof c === "string" ? c : undefined;
  }
}

/**
 * Aucune réponse du serveur (délai dépassé ou serveur injoignable) : il dort
 * peut-être. Seules ces erreurs relancent une lecture pendant le réveil.
 */
export class ErreurSansReponse extends ErreurApi {
  constructor(message: string) {
    super(message);
    this.name = "ErreurSansReponse";
  }
}

const attendre = (ms: number) => new Promise<void>((resoudre) => setTimeout(resoudre, ms));

/** Rappel déclenché quand la session est perdue (rafraîchissement impossible). */
let rappelSessionPerdue: (() => void) | null = null;
export function definirRappelSessionPerdue(cb: () => void): void {
  rappelSessionPerdue = cb;
}

function messageParDefaut(statut: number): string {
  switch (statut) {
    case 400:
      return "Données invalides.";
    case 401:
      return "Session expirée, reconnectez-vous.";
    case 403:
      return "Action non autorisée.";
    case 404:
      return "Ressource introuvable.";
    case 409:
      return "Opération déjà en cours ou en conflit.";
    case 422:
      return "Montant ou données non valides.";
    case 429:
      return "Trop de tentatives. Patientez un instant.";
    case 500:
    case 502:
    case 503:
    case 504:
      return "Le serveur rencontre un problème. Réessayez plus tard.";
    default:
      return "Une erreur est survenue.";
  }
}

function messageDepuisCorps(corps: unknown, statut: number): string {
  if (corps && typeof corps === "object" && "message" in corps) {
    const m = (corps as { message: unknown }).message;
    if (typeof m === "string" && m.length > 0) return m;
    if (Array.isArray(m) && m.length > 0 && typeof m[0] === "string") return m[0];
  }
  if (corps && typeof corps === "object" && "error" in corps) {
    const e = (corps as { error: unknown }).error;
    if (typeof e === "string" && e.length > 0) return e;
  }
  if (typeof corps === "string" && corps.length > 0) return corps;
  return messageParDefaut(statut);
}

function estAbort(e: unknown): boolean {
  if (e instanceof Error) {
    return e.name === "AbortError" || /abort/i.test(e.message);
  }
  return false;
}

// ── Rafraîchissement à vol unique ──────────────────────────────────────────
let refreshEnCours: Promise<string> | null = null;

async function rafraichirJeton(): Promise<string> {
  if (refreshEnCours) return refreshEnCours;
  refreshEnCours = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) throw new ErreurApi("Session expirée, reconnectez-vous.", 401);

    const controleur = new AbortController();
    const t = setTimeout(() => controleur.abort(), DELAI_TIMEOUT_REQUETE_MS);
    try {
      const res = await fetch(`${API_URL}/auth/rafraichir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        signal: controleur.signal,
      });
      reponseRecue();
      if (!res.ok) {
        const corps = await res.json().catch(() => null);
        throw new ErreurApi(messageDepuisCorps(corps, res.status), res.status);
      }
      const data = (await res.json()) as { accessToken: string; refreshToken: string };
      await setJetons(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch (e) {
      if (e instanceof ErreurApi) throw e;
      if (estAbort(e)) throw new ErreurSansReponse(LIB_ERREUR_SERVEUR_REVEIL);
      throw new ErreurSansReponse(LIB_ERREUR_SERVEUR_INJOIGNABLE);
    } finally {
      clearTimeout(t);
      refreshEnCours = null;
    }
  })();
  return refreshEnCours;
}

export interface OptionsRequete {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Requête sans jeton (routes publiques). */
  sansAuth?: boolean;
  /** Réponse en texte brut (ex : jeton de retrait), pas de JSON. */
  brut?: boolean;
  /** Délai maximal en ms (défaut : DELAI_TIMEOUT_REQUETE_MS). Ex. : envoi de photos. */
  delaiMs?: number;
}

async function executer<T>(chemin: string, options: OptionsRequete, dejaRafraichi: boolean): Promise<T> {
  // Vérifie la configuration de l'URL avant d'envoyer la requête.
  if (!API_URL || API_URL.includes("IP_DU_PC")) {
    throw new ErreurApi(
      "L'adresse du serveur n'est pas configurée. " +
        "Renseignez EXPO_PUBLIC_API_URL dans .env (ex. http://192.168.1.42:3000/api/v1).",
    );
  }

  const { method = "GET", body, sansAuth = false, brut = false, delaiMs = DELAI_TIMEOUT_REQUETE_MS } = options;

  // Formulaire avec fichiers : fetch pose lui-même le Content-Type (avec sa
  // limite multipart). Sinon : JSON.
  const estFormulaire = body instanceof FormData;
  const headers: Record<string, string> = estFormulaire ? {} : { "Content-Type": "application/json" };
  if (!sansAuth) {
    const access = await getAccessToken();
    if (access) headers["Authorization"] = `Bearer ${access}`;
  }

  const controleur = new AbortController();
  const t = setTimeout(() => controleur.abort(), delaiMs);

  try {
    const res = await fetch(`${API_URL}${chemin}`, {
      method,
      headers,
      body: estFormulaire ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controleur.signal,
    });
    reponseRecue();

    if (res.status === 401 && !sansAuth && !dejaRafraichi) {
      try {
        await rafraichirJeton();
        return executer<T>(chemin, options, true);
      } catch {
        await effacerJetons();
        rappelSessionPerdue?.();
        throw new ErreurApi("Session expirée, reconnectez-vous.", 401);
      }
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const texteBrut = await res.text();

    if (!res.ok) {
      let corps: unknown = texteBrut;
      if (texteBrut) {
        try {
          corps = JSON.parse(texteBrut);
        } catch {
          /* corps reste le texte brut */
        }
      }
      const objet = corps && typeof corps === "object" ? (corps as Record<string, unknown>) : undefined;
      throw new ErreurApi(messageDepuisCorps(corps, res.status), res.status, objet);
    }

    if (brut) {
      return texteBrut as unknown as T;
    }

    if (!texteBrut) {
      return undefined as T;
    }
    return JSON.parse(texteBrut) as T;
  } catch (e) {
    if (e instanceof ErreurApi) throw e;
    if (estAbort(e)) throw new ErreurSansReponse(LIB_ERREUR_SERVEUR_REVEIL);
    // En développement : la vraie cause dans le terminal d'Expo (le message
    // ci-dessous couvre aussi des erreurs qui ne viennent pas du réseau).
    if (__DEV__) console.warn(`[API] ${method} ${chemin} :`, e);
    throw new ErreurSansReponse(LIB_ERREUR_SERVEUR_INJOIGNABLE);
  } finally {
    clearTimeout(t);
  }
}

/**
 * Effectue une requête typée vers l'API. Gère le rafraîchissement automatique du jeton.
 *
 * Réveil du serveur : sans réponse après DELAI_AVANT_REVEIL_MS, le bandeau
 * « le serveur se réveille » s'affiche. Une **lecture** (GET) sans réponse est
 * relancée toutes les DELAI_ENTRE_ESSAIS_REVEIL_MS, pendant DELAI_REVEIL_MAX_MS
 * au plus. Un **envoi** (POST, PATCH, DELETE) n'est jamais relancé : il aurait
 * pu être reçu (dépôt, retrait…) ; le membre réessaie lui-même.
 */
export async function requete<T>(chemin: string, options: OptionsRequete = {}): Promise<T> {
  const estLecture = (options.method ?? "GET") === "GET";
  const debut = Date.now();
  let finAttente: (() => void) | null = null;
  const minuteur = setTimeout(() => {
    finAttente = debutAttenteLongue();
  }, DELAI_AVANT_REVEIL_MS);

  try {
    for (;;) {
      try {
        return await executer<T>(chemin, options, false);
      } catch (e) {
        const encoreLeTemps = Date.now() - debut + DELAI_ENTRE_ESSAIS_REVEIL_MS < DELAI_REVEIL_MAX_MS;
        if (!estLecture || !(e instanceof ErreurSansReponse) || !encoreLeTemps) throw e;
        // Refus immédiat (serveur qui redémarre) : le bandeau aussi.
        finAttente ??= debutAttenteLongue();
        await attendre(DELAI_ENTRE_ESSAIS_REVEIL_MS);
      }
    }
  } finally {
    clearTimeout(minuteur);
    (finAttente as (() => void) | null)?.();
  }
}
