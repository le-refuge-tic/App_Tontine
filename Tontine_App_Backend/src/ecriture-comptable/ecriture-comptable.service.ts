import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { EcritureComptable } from './entities/ecriture-comptable.entity';
import { CreateEcritureComptableDto } from './dto/create-ecriture-comptable.dto';

@Injectable()
export class EcritureComptableService {
  constructor(
    @InjectRepository(EcritureComptable)
    private readonly repo: Repository<EcritureComptable>,
  ) {}

  /**
   * Écritures de la plus récente à la plus ancienne (l'accueil du mobile garde
   * les premières). `id` départage deux écritures à la même date.
   */
  findAll(membreId?: number, limite?: number): Promise<EcritureComptable[]> {
    return this.repo.find({
      where: membreId !== undefined ? { membre: { id: membreId } } : {},
      order: { date: 'DESC', id: 'DESC' },
      take: limite,
    });
  }

  async findOne(id: number, membreId?: number): Promise<EcritureComptable> {
    const e = await this.repo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!e)
      throw new NotFoundException(`Écriture comptable introuvable : ${id}.`);
    if (membreId !== undefined && e.membre.id !== membreId) {
      throw new NotFoundException(`Écriture comptable introuvable : ${id}.`);
    }
    return e;
  }

  /**
   * Enregistre une écriture comptable à partir d'un DTO. Délègue à
   * `EcritureComptable.enregistrer`, seule voie d'écriture (mêmes contrôles).
   * Sans `manager`, utilise le gestionnaire du dépôt (hors transaction).
   */
  enregistrer(
    dto: CreateEcritureComptableDto,
    manager?: EntityManager,
  ): Promise<EcritureComptable> {
    return EcritureComptable.enregistrer(manager ?? this.repo.manager, {
      type: dto.type,
      montant: dto.montant,
      sens: dto.sens,
      description: dto.description,
      membre: { id: dto.membreId },
      transaction: dto.transactionId ? { id: dto.transactionId } : null,
      cycle: dto.cycleId ? { id: dto.cycleId } : null,
      pret: dto.pretId ? { id: dto.pretId } : null,
      remboursement: dto.remboursementId ? { id: dto.remboursementId } : null,
    });
  }
}
