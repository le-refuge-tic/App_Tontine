import { requete } from "./client";
import { urlRetourPaiement } from "@/utils/paiement";
import type { PaiementDemande, Transaction } from "./types";

export interface ResultatDepot {
  transaction: Transaction;
  /** URL de paiement FedaPay à ouvrir dans le navigateur intégré. Null en paiement direct ou en cas de double-clic. */
  urlPaiement: string | null;
}

/**
 * POST /depots — lance un dépôt de cotisation.
 *
 * Sans `jourIds` ou tableau vide → paie le jour d'aujourd'hui.
 * Avec `jourIds`                → paie ces jours du cycle en cours (en retard
 *                                 dans le cycle, ou à venir : paiement en avance).
 *
 * Le serveur renvoie { transaction, urlPaiement }. `urlPaiement` peut être null
 * si une transaction en_attente identique a été réutilisée (anti-double-clic).
 */
export async function lancerDepot(jourIds: number[] = [], paiement?: PaiementDemande): Promise<ResultatDepot> {
  // urlRetour : adresse de l'app à rouvrir après le paiement (retour automatique).
  const body: { jourIds?: number[]; urlRetour: string } & Partial<PaiementDemande> = {
    urlRetour: urlRetourPaiement(),
    ...paiement,
  };
  if (jourIds.length > 0) body.jourIds = jourIds;

  return requete<ResultatDepot>("/depots", {
    method: "POST",
    body,
  });
}
