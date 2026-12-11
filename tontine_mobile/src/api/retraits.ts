import { EST_MODE_DEMO } from "@/constants/env";
import { apercuRetraitCotisationDemo, delaiDemo, tableauDeBordDemo } from "./fixtures";
import { requete, ErreurApi } from "./client";
import { preparerTransactionDemo } from "./transactions";
import type { ApercuRetraitCotisation, DemandeRetraitEpargne, Transaction } from "./types";

export interface ResultatRetrait {
  transaction: Transaction;
}

export interface ParamsRetrait {
  montant?: number;
  total?: boolean;
  /** Jeton de retrait JWT à courte durée de vie (gardé en mémoire, jamais sur disque). */
  jetonRetrait: string;
  /** Moyen de paiement qui reçoit l'argent (id de GET /pays). Absent : FedaPay détecte l'opérateur. */
  moyenPaiementId?: number;
}

/**
 * POST /retraits — demande un retrait vers Mobile Money.
 *
 * Corps : { montant?, total?, jetonRetrait, moyenPaiementId? }.
 * `montant` et `total` sont exclusifs (l'un ou l'autre).
 * Le jeton est à usage unique ; si le serveur renvoie 401 après consommation,
 * en redemander un via POST /auth/code-retrait/verifier.
 *
 * Codes d'erreur attendus :
 *   422 – montant trop élevé ou solde nul
 *   409 – retrait déjà en cours
 *   401 – jeton invalide / expiré / déjà utilisé
 *   503 – service de paiement indisponible
 */
export async function demanderRetrait(params: ParamsRetrait): Promise<ResultatRetrait> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const montant = params.total ? (tableauDeBordDemo.retirable ?? 0) : (params.montant ?? 0);
    const transaction = preparerTransactionDemo(8001, montant, "retrait");
    return { transaction: { ...transaction, statut: "reussi" } };
  }

  const body: Record<string, unknown> = { jetonRetrait: params.jetonRetrait };
  if (params.total === true) {
    body.total = true;
  } else if (params.montant !== undefined) {
    body.montant = params.montant;
  }
  if (params.moyenPaiementId !== undefined) {
    body.moyenPaiementId = params.moyenPaiementId;
  }

  return requete<ResultatRetrait>("/retraits", {
    method: "POST",
    body,
  });
}

/**
 * GET /retraits/apercu — aperçu calculé par le serveur : pénalité (avant le
 * dernier jour du cycle) ou retenue (à terme), frais et net. Sans jeton.
 * Erreurs : 422 si montant > retirable ou solde nul.
 */
export async function apercuRetrait(demande: DemandeRetraitEpargne): Promise<ApercuRetraitCotisation> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const retirable = tableauDeBordDemo.retirable ?? 0;
    const montant = "total" in demande ? retirable : demande.montant;
    if (montant <= 0 || montant > retirable) {
      throw new ErreurApi("Montant supérieur au solde disponible.", 422);
    }
    return apercuRetraitCotisationDemo(montant);
  }
  const params = "total" in demande ? "total=true" : `montant=${demande.montant}`;
  return requete<ApercuRetraitCotisation>(`/retraits/apercu?${params}`);
}
