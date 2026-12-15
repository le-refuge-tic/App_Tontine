/**
 * Statut d'un cycle de cotisation.
 * Stocké en base sous forme de chaîne en minuscules snake_case.
 */
export enum StatutCycle {
  /** Lancé par le membre, commence à une date future. */
  A_VENIR = 'a_venir',
  EN_COURS = 'en_cours',
  TERMINE = 'termine',
}
