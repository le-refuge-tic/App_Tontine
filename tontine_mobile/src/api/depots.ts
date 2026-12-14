import { EST_MODE_DEMO } from "@/constants/env";
import { delaiDemo, cycleDemo } from "./fixtures";
import { requete } from "./client";
import { preparerTransactionDemo } from "./transactions";
import { urlRetourPaiement } from "@/utils/paiement";
import type { PaiementDemande, Transaction } from "./types";

export interface ResultatDepot {
  transaction: Transaction;
  /** URL de paiement FedaPay à ouvrir dans le navigateur intégré. Null en paiement direct, en démo ou double-clic. */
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
  if (EST_MODE_DEMO) {
    await delaiDemo();
    const montant = jourIds.length > 0
      ? cycleDemo.jours
          .filter((j) => jourIds.includes(j.id))
          .reduce((s, j) => s + j.montantDu, 0)
      : cycleDemo.miseBase;
    const transaction = preparerTransactionDemo(9001, montant > 0 ? montant : cycleDemo.miseBase, "depot");
    return { transaction, urlPaiement: null };
  }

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
