import { calculerFrais } from '../../depot/depot.service';

/** Détail chiffré d'un retrait soumis à une retenue (FCFA entiers). */
export interface CalculRetrait {
  /** Pénalité (cycle en cours vidé avant d'être bouclé) ou retenue (cycle fini). */
  retenue: number;
  /** Frais de retrait (`pourcentage_frais_retrait`). */
  frais: number;
  /** Montant versé au membre : montant − retenue − frais (peut être ≤ 0). */
  net: number;
}

/**
 * Seule source du calcul d'un retrait avec retenue, pour les projets comme
 * pour la cotisation : utilisée par les aperçus et par les retraits réels,
 * pour que les chiffres annoncés et appliqués ne divergent jamais.
 *
 * `baseRetenue` : part du montant soumise à la retenue (par défaut tout le
 * montant). Les frais portent toujours sur tout le montant.
 *
 * TODO(decision) : mode d'arrondi de la retenue (provisoire : entier
 *   supérieur, l'application garde l'arrondi).
 */
export function calculerRetraitAvecRetenue(
  montant: number,
  tauxPourcent: number,
  pourcentageFrais: number,
  baseRetenue: number = montant,
): CalculRetrait {
  const retenue = Math.ceil((baseRetenue * tauxPourcent) / 100);
  const frais = calculerFrais(montant, pourcentageFrais);
  return { retenue, frais, net: montant - retenue - frais };
}
