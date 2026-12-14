/**
 * Statut d'une transaction.
 * Stocké en base sous forme de chaîne en minuscules snake_case.
 */
export enum StatutTransaction {
  EN_ATTENTE = 'en_attente',
  REUSSI = 'reussi',
  ECHOUE = 'echoue',
  /** Dépôt annulé par le membre. Un paiement tardif le fait passer à `reussi`. */
  ANNULE = 'annule',
}
