import { EST_MODE_DEMO } from "@/constants/env";
import {
  delaiDemo,
  epargnesDemoListe,
  epargnesDemoMap,
  prochainIdEpargneDemo,
  tauxDemo,
  apercuRetraitDemo,
  appliquerRetraitDemo,
} from "./fixtures";
import { requete, ErreurApi } from "./client";
import type { ResultatRetrait } from "./retraits";
import { preparerTransactionDemo } from "./transactions";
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return [...epargnesDemoListe()];
  }
  return requete<EpargneVue[]>("/epargnes");
}

/** GET /epargnes/:id — détail d'un projet. */
export async function obtenirEpargne(id: number): Promise<EpargneVue> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const e = epargnesDemoMap().get(id);
    if (!e) throw new Error("Projet introuvable.");
    return e;
  }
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const id = prochainIdEpargneDemo();
    const epargne: EpargneVue = {
      id,
      nom: params.nom,
      montant: 0,
      dateEcheance: null,
      statut: "active",
      objectifMontant: params.objectifMontant,
      objectifAtteintLe: null,
      progressionPourcent: 0,
      apercu: {
        penaliteSiRetraitMaintenant: 0,
        tauxApplicable: tauxDemo.penaliteAnticipee,
        netEstime: 0,
        objectifAtteint: false,
        resteAAtteindre: params.objectifMontant,
      },
    };
    epargnesDemoMap().set(id, epargne);
    const transaction = preparerTransactionDemo(
      9100 + id,
      params.montantInitial,
      "depot",
    );
    return { epargne, transaction, urlPaiement: null };
  }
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const transaction = preparerTransactionDemo(9200 + id, montant, "depot");
    return { transaction, urlPaiement: null };
  }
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const map = epargnesDemoMap();
    const e = map.get(id);
    if (!e) throw new Error("Projet introuvable.");
    const nouvelObjectif =
      params.objectifMontant !== undefined ? params.objectifMontant : e.objectifMontant;
    const nouvelleProgression = Math.min(
      100,
      Math.floor((e.montant * 100) / nouvelObjectif),
    );
    const objectifAtteint = e.montant >= nouvelObjectif;
    const updated: EpargneVue = {
      ...e,
      nom: params.nom ?? e.nom,
      objectifMontant: nouvelObjectif,
      progressionPourcent: nouvelleProgression,
      apercu: {
        ...e.apercu,
        objectifAtteint,
        resteAAtteindre: Math.max(0, nouvelObjectif - e.montant),
        tauxApplicable: objectifAtteint
          ? tauxDemo.retenueEcheance
          : tauxDemo.penaliteAnticipee,
      },
    };
    map.set(id, updated);
    return updated;
  }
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const e = epargnesDemoMap().get(id);
    if (!e) throw new ErreurApi("Projet introuvable.", 404);
    const montant = "total" in demande ? e.montant : demande.montant;
    if (montant <= 0 || montant > e.montant) {
      throw new ErreurApi("Montant supérieur au solde du projet.", 422);
    }
    return apercuRetraitDemo(e, montant);
  }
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
  if (EST_MODE_DEMO) {
    const apercu = await apercuRetraitEpargne(id, demande);
    appliquerRetraitDemo(id, apercu.montant);
    const transaction = preparerTransactionDemo(9500 + id, apercu.netEstime, "retrait");
    return { transaction: { ...transaction, statut: "reussi" } };
  }
  return requete<ResultatRetrait>(`/epargnes/${id}/retraits`, {
    method: "POST",
    body: moyenPaiementId === undefined ? { ...demande, jetonRetrait } : { ...demande, jetonRetrait, moyenPaiementId },
  });
}
