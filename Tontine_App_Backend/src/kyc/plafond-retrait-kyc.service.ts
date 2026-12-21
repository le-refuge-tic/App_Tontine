import { ForbiddenException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Transaction } from '../transaction/entities/transaction.entity';
import { StatutTransaction, TypeTransaction } from '../common/enums';
import { StatutKyc } from './entities/dossier-kyc.entity';
import { lireEtatKyc, StatutKycMembre } from './etat-kyc.util';

/** Code d'erreur renvoyé quand un retrait dépasse le plafond sans KYC. */
export const CODE_KYC_REQUIS = 'KYC_REQUIS';

/** Plafond des retraits d'un membre sans KYC vérifié. */
export interface SituationPlafond {
  statutKyc: StatutKycMembre;
  /** Vrai si le KYC est vérifié : aucun plafond. */
  sansPlafond: boolean;
  plafond: number;
  dureeJours: number;
  /** Retraits (cotisation et projets, en attente ou réussis) sur la durée. */
  dejaRetire: number;
  /** Ce que le membre peut encore retirer sans KYC (0 au moins). */
  resteSansKyc: number;
}

const MESSAGES: Readonly<Record<StatutKycMembre, string>> = {
  a_faire:
    "Ce retrait dépasse le plafond permis sans vérification d'identité : ton KYC n'est pas encore fait.",
  [StatutKyc.EN_ATTENTE]:
    "Ce retrait dépasse le plafond permis sans vérification d'identité : ton KYC n'est pas encore vérifié.",
  [StatutKyc.REFUSE]:
    "Ce retrait dépasse le plafond permis sans vérification d'identité : ton KYC a été refusé, renvoie ton dossier.",
  [StatutKyc.VERIFIE]: '',
};

/**
 * Plafond des retraits sans KYC vérifié (décisions du 21/12/2026) : la somme
 * des retraits de cotisation **et** de projets sur `duree_plafond_retrait_sans_kyc_jours`
 * jours glissants (en attente ou réussis) ne dépasse pas
 * `plafond_retrait_sans_kyc`. Cumul, et non montant par retrait : sinon
 * plusieurs petits retraits contourneraient la règle.
 *
 * Appelé par les aperçus et par les retraits réels (mêmes règles). Pour un
 * retrait réel, l'appeler sous le verrou du portefeuille du membre : deux
 * retraits simultanés ne peuvent pas passer tous les deux sous le plafond.
 */
@Injectable()
export class PlafondRetraitKycService {
  constructor(private readonly parametres: ParametreSystemeService) {}

  async situation(
    manager: EntityManager,
    membreId: number,
  ): Promise<SituationPlafond> {
    const [etat, plafond, dureeJours] = await Promise.all([
      lireEtatKyc(manager, membreId),
      this.parametres.getNumber('plafond_retrait_sans_kyc'),
      this.parametres.getNumber('duree_plafond_retrait_sans_kyc_jours'),
    ]);
    const dejaRetire = await this.retraitsRecents(
      manager,
      membreId,
      dureeJours,
    );
    return {
      statutKyc: etat.statut,
      sansPlafond: etat.statut === StatutKyc.VERIFIE,
      plafond,
      dureeJours,
      dejaRetire,
      resteSansKyc: Math.max(0, plafond - dejaRetire),
    };
  }

  /** 403 `KYC_REQUIS` si ce retrait dépasse le plafond. */
  async verifier(
    manager: EntityManager,
    membreId: number,
    montant: number,
  ): Promise<void> {
    const s = await this.situation(manager, membreId);
    if (s.sansPlafond || montant <= s.resteSansKyc) return;
    throw new ForbiddenException({
      statusCode: 403,
      code: CODE_KYC_REQUIS,
      message: MESSAGES[s.statutKyc],
      statutKyc: s.statutKyc,
      plafond: s.plafond,
      dureeJours: s.dureeJours,
      dejaRetire: s.dejaRetire,
      resteSansKyc: s.resteSansKyc,
    });
  }

  private async retraitsRecents(
    manager: EntityManager,
    membreId: number,
    dureeJours: number,
  ): Promise<number> {
    const resultat = await manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .select('COALESCE(SUM(tx.montant), 0)', 'total')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
      .andWhere('tx.statut IN (:...statuts)', {
        statuts: [StatutTransaction.EN_ATTENTE, StatutTransaction.REUSSI],
      })
      .andWhere('tx.date_operation > now() - make_interval(days => :jours)', {
        jours: dureeJours,
      })
      .getRawOne<{ total: string }>();
    return Number(resultat?.total ?? 0);
  }
}
