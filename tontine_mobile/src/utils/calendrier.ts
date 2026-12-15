import { jourDeLaSemaineISO } from "./dates";

/** Une ligne du calendrier : des jours d'une même semaine ET d'un même mois. */
export interface LigneCalendrier<T> {
  /** Mois au format AAAA-MM. */
  mois: string;
  /** Colonne du premier jour (0 = lundi … 6 = dimanche). */
  colonne: number;
  jours: T[];
  /** Cette ligne est la première de son mois. */
  debutMois: boolean;
  /**
   * Mois suivant, quand son nom tient à droite de cette ligne : les cases
   * libres après le dernier jour sont juste au-dessus du 1er du mois suivant.
   */
  moisSuivant: string | null;
}

/**
 * Range des jours (déjà triés) en lignes, du lundi au dimanche. Quand le mois
 * change en milieu de semaine, le mois suivant commence une ligne plus bas,
 * sous le bon jour : c'est la « marche » entre les deux mois.
 */
export function rangerParSemaine<T>(jours: T[], lireDate: (jour: T) => string): LigneCalendrier<T>[] {
  const lignes: LigneCalendrier<T>[] = [];
  for (const jour of jours) {
    const date = lireDate(jour);
    const mois = date.slice(0, 7);
    const colonne = jourDeLaSemaineISO(date);
    const ligne = lignes.at(-1);
    if (ligne && ligne.mois === mois && colonne !== 0) {
      ligne.jours.push(jour);
      continue;
    }
    const debutMois = ligne?.mois !== mois;
    if (ligne && debutMois && colonne > 0) ligne.moisSuivant = mois;
    lignes.push({ mois, colonne, jours: [jour], debutMois, moisSuivant: null });
  }
  return lignes;
}
