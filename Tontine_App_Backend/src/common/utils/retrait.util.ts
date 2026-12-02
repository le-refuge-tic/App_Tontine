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
 * TODO(decision) : mode d'arrondi de la retenue (provisoire : entier
 *   supérieur, l'application garde l'arrondi).
 */
export function calculerRetraitAvecRetenue(
  montant: number,
  tauxPourcent: number,
  pourcentageFrais: number,
): CalculRetrait {
  const retenue = Math.ceil((montant * tauxPourcent) / 100);
  const frais = calculerFrais(montant, pourcentageFrais);
  return { retenue, frais, net: montant - retenue - frais };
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
