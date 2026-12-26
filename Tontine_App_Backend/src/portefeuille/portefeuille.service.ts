import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Portefeuille } from './entities/portefeuille.entity';
import {
  etatsCyclesRetrait,
  fondsCaisseAffiche,
} from '../retrait/cycles-retrait.util';
import { Transaction } from '../transaction/entities/transaction.entity';
import { StatutTransaction, TypeTransaction } from '../common/enums';

export interface PortefeuilleVue {
  soldeCotisation: number;
  soldeEpargne: number;
  soldeBloque: number;
  fondsCaisseRetenu: number;
  retirable: number;
}

@Injectable()
export class PortefeuilleService {
  constructor(
    @InjectRepository(Portefeuille)
    private readonly repo: Repository<Portefeuille>,
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
  ) {}

  findAll(membreId?: number): Promise<Portefeuille[]> {
    return membreId !== undefined
      ? this.repo.find({ where: { membre: { id: membreId } } })
      : this.repo.find();
  }

  async findOne(id: number, membreId?: number): Promise<Portefeuille> {
    const p = await this.repo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!p) throw new NotFoundException(`Portefeuille introuvable : ${id}.`);
    if (membreId !== undefined && p.membre.id !== membreId) {
      throw new NotFoundException(`Portefeuille introuvable : ${id}.`);
    }
    return p;
  }

  /**
   * Vue du portefeuille du membre connecté.
   *  - `soldeCotisation` ne contient plus le fonds de caisse : il appartient à
   *    l'application dès son prélèvement (décision du 18/12/2026).
   *  - `fondsCaisseRetenu` = fonds des cycles en cours ou qui ont encore de
   *    l'argent : une information pour le membre (`fondsCaisseAffiche`).
   *  - `retirable` = max(0, soldeCotisation − soldeBloque − retraitsEnAttente).
   *
   * Sans aucune écriture, tout vaut 0 sans erreur.
   */
  async trouverMoi(membreId: number): Promise<PortefeuilleVue> {
    // Retraits en attente : on les déduit du retirable pour que le membre ne
    // puisse pas initier deux retraits simultanés.
    // NB : `epargne_id IS NULL` (et `groupe_id IS NULL`) isole les retraits de cotisation des retraits
    // d'épargne (type `retrait` partagé). Un retrait d'épargne en attente ne
    // doit pas réduire le retirable de cotisation.
    const lireRetraitReserve = this.txRepo
      .createQueryBuilder('tx')
      .select('COALESCE(SUM(tx.montant), 0)', 'total')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.type = :type', { type: TypeTransaction.RETRAIT })
      .andWhere('tx.statut = :statut', { statut: StatutTransaction.EN_ATTENTE })
      .andWhere('tx.epargne_id IS NULL')
      .andWhere('tx.groupe_id IS NULL')
      .getRawOne<{ total: string }>();

    // Lectures indépendantes, lancées en même temps.
    const [portefeuille, etatsCycles, retraitReserveResult] = await Promise.all(
      [
        this.repo.findOne({ where: { membre: { id: membreId } } }),
        etatsCyclesRetrait(this.repo.manager, membreId),
        lireRetraitReserve,
      ],
    );
    if (!portefeuille) {
      throw new NotFoundException('Portefeuille introuvable.');
    }
    const fondsCaisseRetenu = fondsCaisseAffiche(etatsCycles);
    const retraitReserve = Number(retraitReserveResult?.total ?? 0);

    const retirable = Math.max(
      0,
      portefeuille.soldeCotisation - portefeuille.soldeBloque - retraitReserve,
    );

    return {
      soldeCotisation: portefeuille.soldeCotisation,
      soldeEpargne: portefeuille.soldeEpargne,
      soldeBloque: portefeuille.soldeBloque,
      fondsCaisseRetenu,
      retirable,
    };
  }

  /** Alias `retirableDuMois` demandé par le contexte (= retirable calculé). */
  async retirableDuMois(membreId: number): Promise<number> {
    const vue = await this.trouverMoi(membreId);
    return vue.retirable;
  }
}
