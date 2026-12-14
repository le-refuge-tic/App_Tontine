import { calculerFrais } from '../../depot/depot.service';

/** Détail chiffré d'un retrait soumis à une retenue (FCFA entiers). */
export interface CalculRetrait {
  /** Pénalité (cycle non bouclé) ou retenue (cycle bouclé). */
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

/** Répartition d'un retrait de cotisation entre argent libre et pénalisé. */
export interface RepartitionRetraitCotisation {
  /** Part venant de cycles bouclés : jamais pénalisée. */
  montantSansPenalite: number;
  /** Part venant de cycles non bouclés : pénalisée. */
  montantPenalise: number;
}

/**
 * Décision du 14/12/2026 : seul l'argent de cycles non bouclés (31 jours pas
 * tous payés) est pénalisé. Le retrait prend d'abord l'argent libre (celui
 * des cycles bouclés), puis l'argent pénalisable.
 *
 * @param retirable    retirable réel du membre (hors fonds de caisse)
 * @param penalisable  argent de cycles non bouclés encore présent, fonds de
 *                     caisse déduits (voir `RetraitService`)
 */
export function repartirRetraitCotisation(
  montant: number,
  retirable: number,
  penalisable: number,
): RepartitionRetraitCotisation {
  const partLibre = Math.max(0, retirable - penalisable);
  const montantSansPenalite = Math.min(montant, partLibre);
  return {
    montantSansPenalite,
    montantPenalise: montant - montantSansPenalite,
  };
}
