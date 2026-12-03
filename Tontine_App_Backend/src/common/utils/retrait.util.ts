import { calculerFrais } from '../../depot/depot.service';

/** Détail chiffré d'un retrait soumis à une retenue (FCFA entiers). */
export interface CalculRetrait {
  /** Pénalité (avant échéance) ou retenue (à terme). */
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
  /** Part venant des cycles terminés : jamais pénalisée. */
  montantSansPenalite: number;
  /** Part versée pendant le cycle en cours : pénalisée avant l'échéance. */
  montantPenalise: number;
}

/**
 * Option A (décision de Pédro, 03/12/2026) : seul l'argent versé pendant le
 * cycle en cours est pénalisé. Le retrait prend d'abord l'argent libre (celui
 * des cycles terminés), puis la part du cycle en cours.
 *
 * Grâce à cet ordre, il n'est pas nécessaire de suivre les retraits passés :
 * tant qu'il reste de l'argent libre, la part du cycle en cours est intacte.
 *
 * @param retirable        retirable réel du membre (hors fonds de caisse)
 * @param partCycleEnCours argent versé depuis le début du cycle en cours,
 *                         fonds de caisse de ce cycle déduit
 */
export function repartirRetraitCotisation(
  montant: number,
  retirable: number,
  partCycleEnCours: number,
): RepartitionRetraitCotisation {
  const partLibre = Math.max(0, retirable - partCycleEnCours);
  const montantSansPenalite = Math.min(montant, partLibre);
  return {
    montantSansPenalite,
    montantPenalise: montant - montantSansPenalite,
  };
}

/**
 * Échéance d'un cycle de cotisation : son dernier jour (`dateFin`).
 * Un retrait est « anticipé » s'il a lieu avant ce jour (dates AAAA-MM-JJ du Bénin).
 * Sans cycle en cours, le retrait est considéré à terme.
 */
export function estRetraitCotisationAnticipe(
  dateJour: string,
  dateFinCycle: string | null,
): boolean {
  return dateFinCycle !== null && dateJour < dateFinCycle;
}
