import { EntityManager } from 'typeorm';
import { StatutCycle } from '../common/enums';

/**
 * Argent de cotisation d'un cycle (décisions du 17-18/12/2026).
 *
 * - Le fonds de caisse appartient à l'application dès son prélèvement : il
 *   n'est jamais dans `disponible`.
 * - `disponible` = cotisations du cycle − fonds de caisse − retraits déjà
 *   faits sur ce cycle (pénalité comprise) − retraits en attente.
 */
export interface EtatCycleRetrait {
  cycleId: number;
  numero: number;
  dateDebut: string;
  dateFin: string;
  statut: StatutCycle;
  /** Ses 31 jours sont payés. */
  estBoucle: boolean;
  /**
   * Terminé, ou bouclé : retrait partiel permis, sans malus. Sinon (en cours
   * et non bouclé), seul « Tout retirer » est permis.
   */
  estFini: boolean;
  /** Fonds de caisse prélevé sur ce cycle (gardé par l'application). */
  fondsCaisse: number;
  disponible: number;
}

interface LigneEtat {
  id: number;
  numero: number;
  date_debut: string;
  date_fin: string;
  statut: StatutCycle;
  boucle: boolean;
  verse: string;
  fonds: string;
  retire: string;
  en_attente: string;
}

/**
 * Seule façon de calculer l'argent d'un cycle : écran Retirer, aperçu,
 * retrait et portefeuille s'en servent tous. Cycles en cours et terminés du
 * membre, le plus récent d'abord (les cycles à venir n'ont pas d'argent).
 */
export async function etatsCyclesRetrait(
  manager: EntityManager,
  membreId: number,
): Promise<EtatCycleRetrait[]> {
  const lignes = await manager.query<LigneEtat[]>(
    `SELECT c.id, c.numero, c.date_debut::text AS date_debut,
            c.date_fin::text AS date_fin, c.statut,
            NOT EXISTS (
              SELECT 1 FROM jours_cotisation j
               WHERE j.cycle_id = c.id AND j.statut NOT IN ('paye', 'rattrape')
            ) AND EXISTS (
              SELECT 1 FROM jours_cotisation j WHERE j.cycle_id = c.id
            ) AS boucle,
            COALESCE((SELECT SUM(CASE WHEN e.sens = 'credit' THEN e.montant ELSE -e.montant END)
                        FROM ecritures_comptables e
                       WHERE e.cycle_id = c.id AND e.type = 'cotisation'), 0) AS verse,
            COALESCE((SELECT SUM(e.montant) FROM ecritures_comptables e
                       WHERE e.cycle_id = c.id AND e.type = 'fonds_caisse'), 0) AS fonds,
            COALESCE((SELECT SUM(e.montant) FROM ecritures_comptables e
                       WHERE e.cycle_id = c.id AND e.sens = 'debit'
                         AND e.type IN ('retrait', 'penalite_cotisation', 'retenue_cotisation')), 0) AS retire,
            COALESCE((SELECT SUM(t.montant) FROM transactions t
                       WHERE t.cycle_id = c.id AND t.type = 'retrait'
                         AND t.statut = 'en_attente'), 0) AS en_attente
       FROM cycles c
       JOIN souscriptions s ON s.id = c.souscription_id
      WHERE s.membre_id = $1 AND c.statut IN ('en_cours', 'termine')
      ORDER BY c.date_debut DESC, c.id DESC`,
    [membreId],
  );
  return lignes.map((l) => {
    const estBoucle = l.boucle === true;
    return {
      cycleId: l.id,
      numero: l.numero,
      dateDebut: l.date_debut,
      dateFin: l.date_fin,
      statut: l.statut,
      estBoucle,
      estFini: l.statut === StatutCycle.TERMINE || estBoucle,
      fondsCaisse: Number(l.fonds),
      disponible: Math.max(
        0,
        Number(l.verse) -
          Number(l.fonds) -
          Number(l.retire) -
          Number(l.en_attente),
      ),
    };
  });
}

/**
 * Fonds de caisse à montrer au membre (barre de répartition, demande de
 * Pédro du 18/12/2026) : celui des cycles en cours ou qui ont encore de
 * l'argent. Il appartient à l'application, ce n'est qu'une information.
 */
export function fondsCaisseAffiche(etats: EtatCycleRetrait[]): number {
  return etats
    .filter((e) => e.statut === StatutCycle.EN_COURS || e.disponible > 0)
    .reduce((s, e) => s + e.fondsCaisse, 0);
}
