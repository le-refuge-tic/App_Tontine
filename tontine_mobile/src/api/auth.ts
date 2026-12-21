import { EST_MODE_DEMO } from "@/constants/env";
import { delaiDemo, membreDemo } from "./fixtures";
import { requete } from "./client";
import { setJetons, effacerJetons } from "./jetons";
import type { Membre, ResultatAuth, VersionsAcceptees } from "./types";

/**
 * POST /auth/inscription — crée le membre et son code de retrait, enregistre
 * l'acceptation des textes légaux (versions lues), émet la paire de jetons.
 */
export async function inscrire(
  params: {
    nom: string;
    phone: string;
    password: string;
    codeRetrait: string;
    codePays: string;
  } & VersionsAcceptees,
): Promise<ResultatAuth> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return { membre: membreDemo, accessToken: "demo-access", refreshToken: "demo-refresh" };
  }
  const res = await requete<ResultatAuth>("/auth/inscription", {
    method: "POST",
    sansAuth: true,
    body: params,
  });
  await setJetons(res.accessToken, res.refreshToken);
  return res;
}

/**
 * POST /auth/verifier-numero — avant le choix du code de retrait : erreur 409 si
 * un compte existe déjà avec ce numéro, 400 s'il est invalide pour le pays.
 */
export async function verifierNumero(params: { phone: string; codePays: string }): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  await requete<never>("/auth/verifier-numero", { method: "POST", sansAuth: true, body: params });
}

/**
 * POST /auth/connexion — vérifie phone + password, émet la paire de jetons.
 * `codePays` permet au serveur de reconstruire le numéro complet.
 */
export async function connecter(params: { phone: string; password: string; codePays: string }): Promise<ResultatAuth> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return { membre: membreDemo, accessToken: "demo-access", refreshToken: "demo-refresh" };
  }
  const res = await requete<ResultatAuth>("/auth/connexion", {
    method: "POST",
    sansAuth: true,
    body: params,
  });
  await setJetons(res.accessToken, res.refreshToken);
  return res;
}

/** POST /auth/deconnexion — révoque le jeton de rafraîchissement, puis efface localement. */
export async function deconnecter(refreshToken: string): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo(200);
    return;
  }
  try {
    await requete<never>("/auth/deconnexion", { method: "POST", body: { refreshToken } });
  } finally {
    await effacerJetons();
  }
}

/** GET /auth/moi — membre connecté, avec son pays et ses moyens de paiement actifs. */
export async function obtenirMoi(): Promise<Membre> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    // Copie : un changement de la démo (ex. KYC envoyé) doit se voir à l'écran.
    return { ...membreDemo };
  }
  return requete<Membre>("/auth/moi");
}

/** POST /auth/accepter-documents — accepte les versions en cours des textes légaux. */
export async function accepterDocuments(versions: VersionsAcceptees): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  await requete<never>("/auth/accepter-documents", { method: "POST", body: versions });
}

/** Nouveaux jetons renvoyés quand le serveur vient de fermer toutes les sessions. */
type JetonsRenouveles = Pick<ResultatAuth, "accessToken" | "refreshToken">;

/** POST /auth/changer-password — ferme les autres sessions, celle-ci reste ouverte. */
export async function changerPassword(params: { ancienPassword: string; nouveauPassword: string }): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  const jetons = await requete<JetonsRenouveles>("/auth/changer-password", { method: "POST", body: params });
  await setJetons(jetons.accessToken, jetons.refreshToken);
}

/** POST /auth/deconnecter-autres-appareils — ferme toutes les sessions sauf celle-ci. */
export async function deconnecterAutresAppareils(): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  const jetons = await requete<JetonsRenouveles>("/auth/deconnecter-autres-appareils", { method: "POST" });
  await setJetons(jetons.accessToken, jetons.refreshToken);
}

/** PATCH /membres/:id — change le nom, renvoie le nom enregistré. */
export async function modifierNom(membreId: number, nom: string): Promise<string> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return nom;
  }
  return (await requete<Membre>(`/membres/${membreId}`, { method: "PATCH", body: { nom } })).nom;
}

/** POST /auth/verifier-password — avant le choix d'un nouveau code : erreur 403 si le mot de passe est faux. */
export async function verifierPassword(password: string): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  await requete<never>("/auth/verifier-password", { method: "POST", body: { password } });
}

/** POST /auth/code-retrait — définit ou change le code de retrait. */
export async function definirCodeRetrait(params: { password: string; codeRetrait: string }): Promise<void> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return;
  }
  await requete<never>("/auth/code-retrait", { method: "POST", body: params });
}

/** POST /auth/code-retrait/verifier — renvoie le jeton de retrait (texte brut). */
export async function verifierCodeRetrait(codeRetrait: string): Promise<string> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return "jeton-de-retrait-demo";
  }
  return requete<string>("/auth/code-retrait/verifier", {
    method: "POST",
    body: { codeRetrait },
    brut: true,
  });
}
