import { EST_MODE_DEMO } from "@/constants/env";
import { apercuRetraitCotisationDemo, cyclesRetirablesDemo, delaiDemo } from "./fixtures";
import { requete, ErreurApi } from "./client";
import { preparerTransactionDemo } from "./transactions";
import type { ApercuRetraitCotisation, CycleRetirable, DemandeRetraitCotisation, Transaction } from "./types";

export interface ResultatRetrait {
  transaction: Transaction;
}

export interface ParamsRetrait {
  /** Cycle dont on retire l'argent (id de GET /retraits/cycles). */
  cycleId: number;
  /** Seulement sur un cycle fini (terminé ou bouclé). */
  montant?: number;
  /** Vider le cycle choisi (« Tout retirer »). */
  total?: boolean;
  /** Jeton de retrait JWT à courte durée de vie (gardé en mémoire, jamais sur disque). */
  jetonRetrait: string;
  /** Moyen de paiement qui reçoit l'argent (id de GET /pays). Absent : FedaPay détecte l'opérateur. */
  moyenPaiementId?: number;
}

/**
 * POST /retraits — demande un retrait vers Mobile Money.
 *
 * Corps : { cycleId, montant?, total?, jetonRetrait, moyenPaiementId? }.
 * `montant` et `total` sont exclusifs (l'un ou l'autre). Cycle en cours non
 * bouclé : seulement `total` (400 sinon). Le retrait ferme le cycle s'il est
 * encore en cours.
 * Le jeton est à usage unique ; si le serveur renvoie 401 après consommation,
 * en redemander un via POST /auth/code-retrait/verifier.
 *
 * Codes d'erreur attendus :
 *   400 – retrait partiel sur un cycle en cours non bouclé
 *   404 – cycle introuvable
 *   422 – montant supérieur à l'argent du cycle, ou cycle vide
 *   409 – retrait déjà en cours
 *   401 – jeton invalide / expiré / déjà utilisé
 *   503 – service de paiement indisponible
 */
export async function demanderRetrait(params: ParamsRetrait): Promise<ResultatRetrait> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const cycle = cyclesRetirablesDemo().find((c) => c.cycleId === params.cycleId);
    const montant = params.total ? (cycle?.disponible ?? 0) : (params.montant ?? 0);
    const transaction = preparerTransactionDemo(8001, montant, "retrait");
    return { transaction: { ...transaction, statut: "reussi" } };
  }

  const body: Record<string, unknown> = { cycleId: params.cycleId, jetonRetrait: params.jetonRetrait };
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

/** GET /retraits/cycles — cycles où il reste de l'argent, le plus récent d'abord. */
export async function cyclesRetirables(): Promise<CycleRetirable[]> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return cyclesRetirablesDemo();
  }
  return requete<CycleRetirable[]>("/retraits/cycles");
}

/**
 * GET /retraits/apercu — aperçu calculé par le serveur pour le cycle choisi :
 * pénalité éventuelle, frais, net, fermeture du cycle. Sans jeton.
 * Erreurs : 400 partiel sur un cycle en cours non bouclé, 422 montant trop élevé.
 */
export async function apercuRetrait(demande: DemandeRetraitCotisation): Promise<ApercuRetraitCotisation> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const cycle = cyclesRetirablesDemo().find((c) => c.cycleId === demande.cycleId);
    if (!cycle) throw new ErreurApi("Cycle introuvable.", 404);
    const montant = "total" in demande ? cycle.disponible : demande.montant;
    if (montant <= 0 || montant > cycle.disponible) {
      throw new ErreurApi("Montant supérieur à l'argent disponible de ce cycle.", 422);
    }
    return apercuRetraitCotisationDemo(cycle, montant);
  }
  const params = "total" in demande ? "total=true" : `montant=${demande.montant}`;
  return requete<ApercuRetraitCotisation>(`/retraits/apercu?cycleId=${demande.cycleId}&${params}`);
}
