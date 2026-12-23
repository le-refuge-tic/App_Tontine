import { requete } from "./client";
import type { ResultatRetrait } from "./retraits";
import type {
  ApercuRetraitEpargne,
  PaiementDemande,
  DemandeRetraitEpargne,
  EpargneVue,
  ResultatCreationEpargne,
  ResultatDepotEpargne,
} from "./types";
import { urlRetourPaiement } from "@/utils/paiement";

// ── Lecture ────────────────────────────────────────────────────────────────

/** GET /epargnes — liste des projets du membre connecté. */
export async function listerEpargnes(): Promise<EpargneVue[]> {
  return requete<EpargneVue[]>("/epargnes");
}

/** GET /epargnes/:id — détail d'un projet. */
export async function obtenirEpargne(id: number): Promise<EpargneVue> {
  return requete<EpargneVue>(`/epargnes/${id}`);
}

// ── Création ───────────────────────────────────────────────────────────────

/** POST /epargnes — crée un projet et initie le premier dépôt. */
export async function creerEpargne(
  params: {
    nom: string;
    montantInitial: number;
    objectifMontant: number;
  },
  paiement?: PaiementDemande,
): Promise<ResultatCreationEpargne> {
  return requete<ResultatCreationEpargne>("/epargnes", {
    method: "POST",
    body: { ...params, urlRetour: urlRetourPaiement(), ...paiement },
  });
}

// ── Dépôt additionnel ─────────────────────────────────────────────────────

/** POST /epargnes/:id/depots — ajoute de l'argent à un projet actif. */
export async function ajouterDepotEpargne(
  id: number,
  montant: number,
  paiement?: PaiementDemande,
): Promise<ResultatDepotEpargne> {
  return requete<ResultatDepotEpargne>(`/epargnes/${id}/depots`, {
    method: "POST",
    body: { montant, urlRetour: urlRetourPaiement(), ...paiement },
  });
}

// ── Modification ──────────────────────────────────────────────────────────

/** PATCH /epargnes/:id — modifie nom et/ou objectif d'un projet actif. */
export async function modifierEpargne(
  id: number,
  params: { nom?: string; objectifMontant?: number },
): Promise<EpargneVue> {
  return requete<EpargneVue>(`/epargnes/${id}`, {
    method: "PATCH",
    body: params,
  });
}

// ── Retrait ────────────────────────────────────────────────────────────────

function versParamsRequete(demande: DemandeRetraitEpargne): string {
  return "total" in demande ? "total=true" : `montant=${demande.montant}`;
}

/**
 * GET /epargnes/:id/apercu-retrait — aperçu calculé par le serveur (taux,
 * retenue, frais, net). Lecture seule : ne consomme pas de jeton.
 * Erreurs : 422 si montant > solde ou solde nul, 404 si projet inconnu.
 */
export async function apercuRetraitEpargne(
  id: number,
  demande: DemandeRetraitEpargne,
): Promise<ApercuRetraitEpargne> {
  return requete<ApercuRetraitEpargne>(
    `/epargnes/${id}/apercu-retrait?${versParamsRequete(demande)}`,
  );
}

/**
 * POST /epargnes/:id/retraits — retrait vers Mobile Money (jeton requis).
 * Mêmes codes d'erreur que POST /retraits : 401 jeton, 409 retrait en cours,
 * 422 montant invalide ou trop faible, 503 paiement indisponible.
 */
export async function retirerEpargne(
  id: number,
  demande: DemandeRetraitEpargne,
  jetonRetrait: string,
  /** Moyen de paiement qui reçoit l'argent. Absent : FedaPay détecte l'opérateur. */
  moyenPaiementId?: number,
): Promise<ResultatRetrait> {
  return requete<ResultatRetrait>(`/epargnes/${id}/retraits`, {
    method: "POST",
    body: moyenPaiementId === undefined ? { ...demande, jetonRetrait } : { ...demande, jetonRetrait, moyenPaiementId },
  });
}
