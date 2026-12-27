import { EntityManager } from 'typeorm';
import { StatutEcheanceGroupe } from './entities/echeance-groupe.entity';
import { StatutGroupe } from './entities/groupe.entity';
import { StatutTourGroupe } from './entities/tour-groupe.entity';

/**
 * Retards : ce qui reste à payer sur les tours clôturés. Même règle que
 * `dettesDe` (`repartition-groupe.ts`), en SQL pour lire plusieurs groupes en
 * une requête. La part du bénéficiaire dans son propre tour est `compensee`.
 */
export const RETARDS_GROUPE = `
  SELECT t.groupe_id, a.membre_id, e.montant - e.montant_paye AS reste
    FROM echeances_groupe e
    JOIN tours_groupe t ON t.id = e.tour_id
    JOIN mains_groupe mg ON mg.id = e.main_id
    JOIN adhesions_groupe a ON a.id = mg.adhesion_id
   WHERE t.statut = '${StatutTourGroupe.CLOTURE}'
     AND e.statut = '${StatutEcheanceGroupe.A_PAYER}'`;

export interface GroupeDuMembre {
  id: number;
  nom: string;
  statut: StatutGroupe;
  nombreMains: number;
  estCreateur: boolean;
  /** Ce que le membre doit sur les tours déjà clôturés. */
  retards: number;
}

/** Groupes dont le membre fait partie (fiche de l'administrateur). */
export async function lireGroupesDuMembre(
  manager: EntityManager,
  membreId: number,
): Promise<GroupeDuMembre[]> {
  const lignes = await manager.query<
    (Omit<GroupeDuMembre, 'retards'> & { retards: string })[]
  >(
    `SELECT g.id, g.nom, g.statut, a.nombre_mains AS "nombreMains",
            g.createur_id = a.membre_id AS "estCreateur",
            (SELECT COALESCE(SUM(r.reste), 0) FROM (${RETARDS_GROUPE}) r
              WHERE r.groupe_id = g.id AND r.membre_id = a.membre_id) AS retards
       FROM adhesions_groupe a
       JOIN groupes g ON g.id = a.groupe_id
      WHERE a.membre_id = $1 AND a.quitte_le IS NULL
      ORDER BY g.id DESC`,
    [membreId],
  );
  return lignes.map((l) => ({ ...l, retards: Number(l.retards) }));
}
