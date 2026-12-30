/** Haut d'un axe : 1, 2, 2,5 ou 5 suivi de zéros, au moins égal au maximum. */
export function hautAxe(maximum: number): number {
  if (maximum <= 0) return 0;
  const puissance = 10 ** Math.floor(Math.log10(maximum));
  return [1, 2, 2.5, 5, 10].map((n) => n * puissance).find((v) => v >= maximum)!;
}

const court = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
/** « 25 k » : repère d'axe seulement, jamais un montant à lire. */
export const formaterCourt = (valeur: number): string => court.format(valeur);
