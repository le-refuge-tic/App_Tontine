import { requete } from "./client";
import type { Transaction } from "./types";

/** GET /transactions — transactions Mobile Money du membre. */
export async function listerTransactions(): Promise<Transaction[]> {
  return requete<Transaction[]>("/transactions");
}

/** GET /transactions/:id — statut d'une transaction (pour le polling de paiement). */
export async function obtenirTransaction(id: number): Promise<Transaction> {
  return requete<Transaction>(`/transactions/${id}`);
}

/**
 * POST /transactions/:id/annuler — annule un dépôt en attente. Renvoie l'état
 * réel : `reussi` si le paiement était déjà passé.
 */
export async function annulerTransaction(id: number): Promise<Transaction> {
  return requete<Transaction>(`/transactions/${id}/annuler`, { method: "POST" });
}
