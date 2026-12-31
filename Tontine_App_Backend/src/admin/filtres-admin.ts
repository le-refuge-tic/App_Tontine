import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { Role, StatutMembre, StatutTransaction } from '../common/enums';
import { STATUT_KYC_MEMBRE } from '../kyc/etat-kyc.util';
import { RETRAIT_LENT_MS } from '../transaction/transaction.service';
import { COMPTE_BLOQUE } from './pilotage.service';
import { FiltresMembresDto, FiltresTransactionsDto } from './dto/admin.dto';

/** Argent d'un membre (cotisation, projets, groupes), alias `pf` du portefeuille. */
export const SOLDE_TOTAL = `(COALESCE(pf.solde_cotisation, 0) + COALESCE(pf.solde_epargne, 0) + COALESCE(pf.solde_groupe, 0))`;

/** « Contient ce texte » : les jokers `%` et `_` tapés sont cherchés tels quels. */
const contient = (texte: string): string =>
  `%${texte.trim().replace(/[\\%_]/g, '\\$&')}%`;

/**
 * Filtres des transactions (alias `tx`, membre joint `m`) : les mêmes pour la
 * liste, les totaux et l'export, pour que les trois parlent des mêmes lignes.
 */
export function filtrerTransactions<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  f: FiltresTransactionsDto,
): SelectQueryBuilder<T> {
  if (f.recherche?.trim()) {
    qb.andWhere(
      `(m.nom ILIKE :r OR m.phone LIKE :r OR tx.reference_unique ILIKE :r OR tx.id_fedapay = :idFedapay)`,
      { r: contient(f.recherche), idFedapay: f.recherche.trim() },
    );
  }
  if (f.membreId) {
    qb.andWhere('tx.membre_id = :membreId', { membreId: f.membreId });
  }
  if (f.groupeId) {
    qb.andWhere('tx.groupe_id = :groupeId', { groupeId: f.groupeId });
  }
  if (f.statut) qb.andWhere('tx.statut = :statut', { statut: f.statut });
  if (f.type) qb.andWhere('tx.type = :type', { type: f.type });
  // Même règle que le compteur « À traiter ».
  if (f.lent) {
    qb.andWhere('tx.statut = :attente AND tx.date_operation < :limiteLent', {
      attente: StatutTransaction.EN_ATTENTE,
      limiteLent: new Date(Date.now() - RETRAIT_LENT_MS),
    });
  }
  // Un jour commence à minuit dans le pays du membre, pas à celui de la base.
  const fuseau = '(SELECT fuseau FROM pays WHERE code = m.code_pays)';
  if (f.du) {
    qb.andWhere(
      `tx.date_operation >= (:du::date::timestamp AT TIME ZONE ${fuseau})`,
      { du: f.du },
    );
  }
  // `au` inclus : jusqu'au lendemain exclu.
  if (f.au) {
    qb.andWhere(
      `tx.date_operation < ((:au::date + 1)::timestamp AT TIME ZONE ${fuseau})`,
      { au: f.au },
    );
  }
  return qb;
}

/** Filtres et tri des membres (alias `m`, portefeuille joint `pf`) : liste et export. */
export function filtrerMembres<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  f: FiltresMembresDto,
): SelectQueryBuilder<T> {
  if (f.recherche?.trim()) {
    qb.andWhere('(m.nom ILIKE :r OR m.phone LIKE :r)', {
      r: contient(f.recherche),
    });
  }
  if (f.statut) qb.andWhere('m.statut = :statut', { statut: f.statut });
  // Même règle que le compteur « À traiter » : un compte clôturé n'est plus à débloquer.
  if (f.bloque) {
    qb.andWhere(COMPTE_BLOQUE).andWhere('m.statut <> :cloture', {
      cloture: StatutMembre.CLOTURE,
    });
  }
  // Un administrateur n'a pas d'identité à faire vérifier.
  if (f.kyc) {
    qb.andWhere(`${STATUT_KYC_MEMBRE} = :kyc AND m.role = :membre`, {
      kyc: f.kyc,
      membre: Role.MEMBRE,
    });
  }
  if (f.tri === 'nom') {
    // Ordre français : « Élodie » entre « Edna » et « Emma ».
    qb.addSelect('m.nom COLLATE "fr-x-icu"', 'cle_tri').orderBy('cle_tri');
  } else if (f.tri === 'solde') {
    qb.addSelect(SOLDE_TOTAL, 'cle_tri').orderBy('cle_tri', 'DESC');
  } else {
    qb.orderBy('m.dateInscription', 'DESC');
  }
  return qb.addOrderBy('m.id', 'DESC');
}
