/**
 * Paramètres système lus par le code : les supprimer ferait échouer des
 * opérations (dépôts, retraits, connexion…). Leur suppression est refusée ;
 * on peut seulement modifier leur valeur.
 */
export const PARAMETRES_INDISPENSABLES: ReadonlySet<string> = new Set([
  'mise_minimale',
  'epargne_minimale',
  'pourcentage_frais_fedapay',
  'pourcentage_frais_retrait',
  'penalite_epargne_anticipee',
  'retenue_epargne_echeance',
  'penalite_retrait_cotisation',
  'retenue_retrait_cotisation',
  'rappel_fin_cycle_1',
  'rappel_fin_cycle_2',
  'score_periode_mois',
  'score_poids_regularite',
  'score_poids_cycles_boucles',
  'score_poids_retraits',
  'score_poids_anciennete',
  'score_poids_projets',
  'score_points_par_retrait_penalise',
  'score_seuil_correct',
  'score_seuil_fiable',
  'score_seuil_tres_fiable',
  'max_tentatives_connexion',
  'duree_blocage_connexion_minutes',
  'max_tentatives_code_retrait',
  'duree_blocage_code_retrait_minutes',
  'plafond_retrait_sans_kyc',
  'duree_plafond_retrait_sans_kyc_jours',
  'groupe_tailles',
  'groupe_cotisation_minimale',
  'groupe_cagnotte_maximale',
  'groupe_part_mains_par_personne',
  'groupe_commission',
]);
