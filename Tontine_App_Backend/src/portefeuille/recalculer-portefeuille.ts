import { EntityManager } from 'typeorm';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { Portefeuille } from './entities/portefeuille.entity';

/**
 * Recalcule le portefeuille du membre depuis le grand livre des écritures.
 *
 * - soldeCotisation = SUM(cotisation credit) − SUM(cotisation debit)
 *                     − SUM(retrait|penalite_cotisation|retenue_cotisation debit)
 *                     − SUM(fonds_caisse debit)
 *   Le fonds de caisse appartient à l'application dès son prélèvement
 *   (décision du 18/12/2026) : il n'est jamais dans le solde du membre.
 *   `liberation_fonds` n'est plus écrite (anciennes données : base remise à zéro).
 * - soldeEpargne    = SUM(epargne credit) − SUM(epargne|retrait_epargne|penalite|retenue_epargne debit)
 * - soldeBloque     = SUM(gage_bloque credit) − SUM(gage_libere|gage_preleve debit)
 * - soldeGroupe     = SUM(cagnotte_groupe|trop_percu_groupe credit)
 *                     − SUM(commission_groupe|dette_groupe|retrait_groupe debit)
 *   Un versement (`cotisation_groupe`) appartient au groupe : aucun solde.
 *
 * À appeler avec le verrou du portefeuille déjà posé.
 */
export async function recalculerPortefeuille(
  membreId: number,
  manager: EntityManager,
): Promise<void> {
  const eRepo = manager.getRepository(EcritureComptable);

  const rawResult = await eRepo
    .createQueryBuilder('e')
    .select(
      `COALESCE(SUM(CASE WHEN e.type = 'cotisation' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
      'coti_credit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type = 'cotisation' AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
      'coti_debit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type IN ('retrait','fonds_caisse','penalite_cotisation','retenue_cotisation') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
      'retrait_debit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type = 'epargne' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
      'epargne_credit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type IN ('epargne','retrait_epargne','penalite','retenue_epargne') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
      'epargne_debit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type = 'gage_bloque' AND e.sens = 'credit' THEN e.montant ELSE 0 END), 0)`,
      'bloque_credit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type IN ('gage_libere','gage_preleve') AND e.sens = 'debit' THEN e.montant ELSE 0 END), 0)`,
      'bloque_debit',
    )
    .addSelect(
      `COALESCE(SUM(CASE WHEN e.type IN ('cagnotte_groupe','trop_percu_groupe') THEN e.montant WHEN e.type IN ('commission_groupe','dette_groupe','retrait_groupe') THEN -e.montant ELSE 0 END), 0)`,
      'groupe_net',
    )
    .where('e.membre_id = :membreId', { membreId })
    .getRawOne<{
      coti_credit: string;
      coti_debit: string;
      retrait_debit: string;
      epargne_credit: string;
      epargne_debit: string;
      bloque_credit: string;
      bloque_debit: string;
      groupe_net: string;
    }>();

  const soldeCotisation = Math.max(
    0,
    Number(rawResult?.coti_credit ?? 0) -
      Number(rawResult?.coti_debit ?? 0) -
      Number(rawResult?.retrait_debit ?? 0),
  );
  const soldeEpargne = Math.max(
    0,
    Number(rawResult?.epargne_credit ?? 0) -
      Number(rawResult?.epargne_debit ?? 0),
  );
  const soldeBloque = Math.max(
    0,
    Number(rawResult?.bloque_credit ?? 0) -
      Number(rawResult?.bloque_debit ?? 0),
  );
  const soldeGroupe = Math.max(0, Number(rawResult?.groupe_net ?? 0));
  await manager
    .getRepository(Portefeuille)
    .update(
      { membre: { id: membreId } },
      { soldeCotisation, soldeEpargne, soldeBloque, soldeGroupe },
    );
}
