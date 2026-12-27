/**
 * Dernier état de chaque liste (filtres, page, défilement), pour y revenir au
 * même endroit depuis une fiche ou le menu. Une recherche peut contenir un nom
 * ou un numéro : gardé dans l'onglet seulement (`sessionStorage`), et effacé à
 * la déconnexion.
 */
interface Position {
  /** Partie « ?statut=… » de l'adresse. */
  filtres: string;
  /** Défilement, en pixels. */
  haut: number;
}

const CLE = "positions";

function toutes(): Record<string, Position> {
  try {
    return JSON.parse(sessionStorage.getItem(CLE) ?? "{}") as Record<string, Position>;
  } catch {
    return {};
  }
}

export function noterPosition(chemin: string, position: Partial<Position>): void {
  const avant = toutes();
  try {
    const actuelle = avant[chemin] ?? { filtres: "", haut: 0 };
    sessionStorage.setItem(CLE, JSON.stringify({ ...avant, [chemin]: { ...actuelle, ...position } }));
  } catch {
    // Stockage refusé par le navigateur : les listes repartent du début.
  }
}

export const hauteurNotee = (chemin: string): number => toutes()[chemin]?.haut ?? 0;

/** Adresse d'une liste, avec ses derniers filtres. */
export const adresseListe = (chemin: string): string => chemin + (toutes()[chemin]?.filtres ?? "");

export function oublierPositions(): void {
  try {
    sessionStorage.removeItem(CLE);
  } catch {
    // Rien n'a pu être gardé.
  }
}
