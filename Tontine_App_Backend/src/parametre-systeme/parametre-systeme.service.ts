import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ParametreSysteme } from './entities/parametre-systeme.entity';
import {
  ActionAdmin,
  TypeActionAdmin,
} from '../admin/entities/action-admin.entity';
import {
  normaliserValeurParametre,
  PARAMETRES_SANS_EFFET,
  REGLES_PARAMETRES,
  RegleParametre,
} from './regles-parametres';
import { CreateParametreSystemeDto } from './dto/create-parametre-systeme.dto';
import { UpdateParametreSystemeDto } from './dto/update-parametre-systeme.dto';

export interface ParametreAvecRegle extends ParametreSysteme {
  /** Forme attendue de la valeur. Null : texte libre. */
  regle: RegleParametre | null;
  /** Vrai : aucun code ne lit ce paramètre, le changer ne sert à rien. */
  sansEffet: boolean;
}

/**
 * Service des paramètres système. Expose `getNumber` et `getString` utilisés
 * par les autres services pour récupérer la configuration métier (mise minimale,
 * pénalité, multiplicateur de prêt, etc.).
 */
@Injectable()
export class ParametreSystemeService {
  constructor(
    @InjectRepository(ParametreSysteme)
    private readonly repo: Repository<ParametreSysteme>,
  ) {}

  /** Tous les paramètres, avec leur règle de saisie (pour le site admin). */
  async findAll(): Promise<ParametreAvecRegle[]> {
    const parametres = await this.repo.find({ order: { cle: 'ASC' } });
    return parametres.map((p) => ({
      ...p,
      regle: REGLES_PARAMETRES[p.cle] ?? null,
      sansEffet: PARAMETRES_SANS_EFFET.has(p.cle),
    }));
  }

  async findOne(cle: string): Promise<ParametreSysteme> {
    const param = await this.repo.findOneBy({ cle });
    if (!param) {
      throw new NotFoundException(
        `Paramètre système introuvable : « ${cle} ».`,
      );
    }
    return param;
  }

  /**
   * Crée un paramètre (admin). Refusé si la clé existe déjà (409 : utiliser
   * PATCH) ou si la valeur ne respecte pas la règle du paramètre (400).
   * Journalisé dans `actions_admin`.
   */
  async create(
    adminId: number,
    dto: CreateParametreSystemeDto,
  ): Promise<ParametreSysteme> {
    const cle = dto.cle.trim();
    const valeur = normaliserValeurParametre(cle, dto.valeur);
    if (await this.repo.findOneBy({ cle })) {
      throw new ConflictException(
        `Le paramètre « ${cle} » existe déjà : modifiez-le avec PATCH /parametres-systeme/${cle}.`,
      );
    }
    return this.repo.manager.transaction(async (manager) => {
      const enregistre = await manager
        .getRepository(ParametreSysteme)
        .save({ cle, valeur, description: dto.description ?? null });
      await this.journaliser(
        manager,
        adminId,
        TypeActionAdmin.CREER_PARAMETRE,
        cle,
        {
          apres: { valeur, description: enregistre.description },
        },
      );
      return enregistre;
    });
  }

  /**
   * Modifie la valeur et/ou la description d'un paramètre (admin). La clé ne
   * change jamais. Valeur contrôlée selon la règle du paramètre (400).
   * Journalisé avec l'ancienne et la nouvelle valeur.
   */
  async update(
    adminId: number,
    cle: string,
    dto: UpdateParametreSystemeDto,
  ): Promise<ParametreSysteme> {
    if (dto.valeur === undefined && dto.description === undefined) {
      throw new BadRequestException(
        'Indiquez au moins une valeur ou une description.',
      );
    }
    const param = await this.findOne(cle);
    const avant = { valeur: param.valeur, description: param.description };
    const apres = {
      valeur:
        dto.valeur === undefined
          ? param.valeur
          : normaliserValeurParametre(cle, dto.valeur),
      description:
        dto.description === undefined ? param.description : dto.description,
    };
    if (
      apres.valeur === avant.valeur &&
      apres.description === avant.description
    ) {
      return param; // Rien ne change : rien à enregistrer ni à journaliser.
    }
    return this.repo.manager.transaction(async (manager) => {
      const enregistre = await manager
        .getRepository(ParametreSysteme)
        .save({ ...param, ...apres });
      await this.journaliser(
        manager,
        adminId,
        TypeActionAdmin.MODIFIER_PARAMETRE,
        cle,
        {
          avant,
          apres,
        },
      );
      return enregistre;
    });
  }

  private async journaliser(
    manager: EntityManager,
    adminId: number,
    action: TypeActionAdmin,
    cle: string,
    details: Record<string, unknown>,
  ): Promise<void> {
    const repo = manager.getRepository(ActionAdmin);
    await repo.save(
      repo.create({
        admin: { id: adminId },
        membreCible: null,
        action,
        entite: 'parametre_systeme',
        entiteId: cle,
        details,
      }),
    );
  }

  /**
   * Renvoie la valeur d'un paramètre convertie en nombre. Lève une erreur
   * claire si la clé est absente ou si la valeur n'est pas numérique.
   *
   * `_codePays` : réservé pour un futur jeu de paramètres par pays. Décision
   * du 11/12/2026 : un seul jeu pour tous les pays, le pays est donc ignoré.
   * Pour passer à un jeu par pays, seule cette méthode (et `getString`) et une
   * migration (colonne `code_pays` dans `parametres_systeme`) changeront :
   * chercher d'abord la valeur du pays, sinon la valeur générale.
   */
  async getNumber(cle: string, _codePays?: string): Promise<number> {
    const param = await this.repo.findOneBy({ cle });
    if (!param) {
      throw new Error(`Paramètre système introuvable : « ${cle} ».`);
    }
    const valeur = Number(param.valeur);
    if (Number.isNaN(valeur)) {
      throw new Error(
        `Le paramètre système « ${cle} » n'est pas numérique (valeur : « ${param.valeur} »).`,
      );
    }
    return valeur;
  }

  /**
   * Renvoie la valeur (chaîne) d'un paramètre. Lève une erreur claire si la
   * clé est absente. `_codePays` : voir `getNumber`.
   */
  async getString(cle: string, _codePays?: string): Promise<string> {
    const param = await this.repo.findOneBy({ cle });
    if (!param) {
      throw new Error(`Paramètre système introuvable : « ${cle} ».`);
    }
    return param.valeur;
  }
}
