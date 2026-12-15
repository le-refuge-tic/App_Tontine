// Échelle des rayons d'arrondi.

export const rayons = {
  /** Cartes principales. */
  carte: 20,
  /** Boutons. */
  bouton: 14,
  /** Contrôles segmentés et pastilles (pilule). */
  pilule: 999,
  /** Cases du carnet du mois. */
  case: 12,
  /** Champs de saisie. */
  champ: 14,
  /** Feuille basse (bottom sheet). */
  feuille: 28,
  /** Petites pastilles d'icône. */
  pastille: 12,
} as const;

export type Rayons = typeof rayons;
