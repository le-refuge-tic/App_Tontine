import { EntityManager } from 'typeorm';
import { DossierKyc, StatutKyc } from './entities/dossier-kyc.entity';

/** `a_faire` : aucun dossier envoyé. Sinon, statut du dossier le plus récent. */
export type StatutKycMembre = 'a_faire' | StatutKyc;

export interface EtatKyc {
  statut: StatutKycMembre;
  /** Dossier le plus récent (null : aucun). */
  dossierId: number | null;
  /** Motif du dernier refus (statut `refuse` seulement). */
  motifRefus: string | null;
  soumisLe: Date | null;
  decideLe: Date | null;
}

/**
 * Même règle que `lireEtatKyc`, en SQL, pour une liste de membres (alias `m`) :
 * statut du dossier le plus récent, `a_faire` sans dossier.
 */
export const STATUT_KYC_MEMBRE = `COALESCE((SELECT d.statut::text FROM dossiers_kyc d WHERE d.membre_id = m.id ORDER BY d.soumis_le DESC, d.id DESC LIMIT 1), 'a_faire')`;

/**
 * État KYC d'un membre : celui de son dossier le plus récent. Seule voie de
 * lecture (avec `STATUT_KYC_MEMBRE`), partagée par `/auth/moi`, `/kyc/moi`, la fiche admin et le
 * plafond des retraits.
 */
export async function lireEtatKyc(
  manager: EntityManager,
  membreId: number,
): Promise<EtatKyc> {
  const dossier = await manager
    .getRepository(DossierKyc)
    .createQueryBuilder('d')
    .where('d.membre_id = :membreId', { membreId })
    .orderBy('d.soumisLe', 'DESC')
    .addOrderBy('d.id', 'DESC')
    .getOne();
  if (!dossier) {
    return {
      statut: 'a_faire',
      dossierId: null,
      motifRefus: null,
      soumisLe: null,
      decideLe: null,
    };
  }
  return {
    statut: dossier.statut,
    dossierId: dossier.id,
    motifRefus: dossier.statut === StatutKyc.REFUSE ? dossier.motifRefus : null,
    soumisLe: dossier.soumisLe,
    decideLe: dossier.decideLe,
  };
}
