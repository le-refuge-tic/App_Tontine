import { Repository } from 'typeorm';
import { EcritureComptable } from './entities/ecriture-comptable.entity';

/** Fonds prélevés moins fonds soldés. */
const SOMME_VERROUILLEE = `COALESCE(SUM(CASE WHEN e.type = 'fonds_caisse' THEN e.montant WHEN e.type = 'liberation_fonds' THEN -e.montant ELSE 0 END), 0)`;

/**
 * Fonds de caisse encore verrouillés dans le solde du membre.
 *
 * Chaque cycle a son propre fonds (la mise du cycle), prélevé une fois. Un
 * retrait partiel n'y touche pas ; un retrait total les solde tous
 * (`liberation_fonds`). Ceux déjà soldés ne doivent plus jamais être comptés :
 * sinon un membre qui recommence à cotiser les paie une deuxième fois.
 *
 * Seule façon de calculer ce montant : ne pas additionner les écritures
 * `fonds_caisse` ailleurs.
 */
export async function fondsCaisseVerrouilles(
  repo: Repository<EcritureComptable>,
  membreId: number,
): Promise<number> {
  const resultat = await repo
    .createQueryBuilder('e')
    .select(SOMME_VERROUILLEE, 'total')
    .where('e.membre_id = :membreId', { membreId })
    .getRawOne<{ total: string }>();
  return Math.max(0, Number(resultat?.total ?? 0));
}

/** Même calcul pour tous les membres réunis (tableau de bord de l'admin). */
export async function totalFondsCaisseVerrouilles(
  repo: Repository<EcritureComptable>,
): Promise<number> {
  const resultat = await repo
    .createQueryBuilder('e')
    .select(SOMME_VERROUILLEE, 'total')
    .getRawOne<{ total: string }>();
  return Math.max(0, Number(resultat?.total ?? 0));
}
