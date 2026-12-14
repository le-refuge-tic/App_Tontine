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
  'max_tentatives_connexion',
  'duree_blocage_connexion_minutes',
  'max_tentatives_code_retrait',
  'duree_blocage_code_retrait_minutes',
]);
