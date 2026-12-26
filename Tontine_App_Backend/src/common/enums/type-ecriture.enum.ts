/**
 * Type d'une écriture comptable dans le grand livre.
 * Stocké en base sous forme de chaîne en minuscules snake_case.
 * Liste extensible : ajouter toute nouvelle valeur côté TS et via une migration
 * `ALTER TYPE ... ADD VALUE` côté base de données.
 */
export enum TypeEcriture {
  COTISATION = 'cotisation',
  FONDS_CAISSE = 'fonds_caisse',
  RETRAIT = 'retrait',
  EPARGNE = 'epargne',
  RETRAIT_EPARGNE = 'retrait_epargne',
  PENALITE = 'penalite',
  RETENUE_EPARGNE = 'retenue_epargne',
  INTERET = 'interet',
  GAGE_BLOQUE = 'gage_bloque',
  GAGE_LIBERE = 'gage_libere',
  GAGE_PRELEVE = 'gage_preleve',
  PRET_OCTROYE = 'pret_octroye',
  REMBOURSEMENT = 'remboursement',
  /**
   * PLUS ÉCRITE depuis le 18/12/2026 : le fonds de caisse sort du solde du
   * membre dès son prélèvement (`fonds_caisse`). Valeur gardée dans l'enum
   * PostgreSQL (une valeur d'enum ne se retire pas sans risque).
   */
  LIBERATION_FONDS = 'liberation_fonds',
  /** Pénalité : cycle en cours vidé avant d'être bouclé (`penalite_retrait_cotisation`). */
  PENALITE_COTISATION = 'penalite_cotisation',
  /** Retenue sur un retrait de cotisation d'un cycle fini (`retenue_retrait_cotisation`). */
  RETENUE_COTISATION = 'retenue_cotisation',
  /** Versement d'un membre à son groupe (débit). Ne touche aucun solde. */
  COTISATION_GROUPE = 'cotisation_groupe',
  /** Argent d'un tour reçu par son bénéficiaire (crédit du solde de groupe). */
  CAGNOTTE_GROUPE = 'cagnotte_groupe',
  /** Versement pour une échéance déjà réglée, rendu au payeur (crédit). */
  TROP_PERCU_GROUPE = 'trop_percu_groupe',
  /** Commission de l'application sur la cagnotte (débit). */
  COMMISSION_GROUPE = 'commission_groupe',
  /** Retards du bénéficiaire déduits de ce qu'il reçoit (débit). */
  DETTE_GROUPE = 'dette_groupe',
  RETRAIT_GROUPE = 'retrait_groupe',
}
