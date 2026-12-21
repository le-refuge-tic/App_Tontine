/**
 * Type d'une notification envoyée à un membre.
 * Stocké en base sous forme de chaîne en minuscules snake_case.
 * Liste extensible : ajouter toute nouvelle valeur côté TS et via une migration
 * `ALTER TYPE ... ADD VALUE` côté base de données.
 */
export enum TypeNotification {
  RAPPEL_PAIEMENT = 'rappel_paiement',
  RETRAIT_EFFECTUE = 'retrait_effectue',
  /** Rappel avant la fin du cycle : commencer un nouveau cycle ? */
  FIN_CYCLE = 'fin_cycle',
  /** Dépôt payé après avoir été refusé ou annulé dans l'application. */
  DEPOT_CONFIRME = 'depot_confirme',
  /** Identité vérifiée par un administrateur : plus de plafond de retrait. */
  KYC_VERIFIE = 'kyc_verifie',
  /** Dossier KYC refusé (motif dans le message) : à renvoyer. */
  KYC_REFUSE = 'kyc_refuse',
}
