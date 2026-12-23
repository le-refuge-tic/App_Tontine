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
 * Durée de vie des valeurs gardées en mémoire. Un changement fait par
 * l'administrateur s'applique tout de suite (`oublierValeurs`) ; ce délai sert
 * aux changements faits hors de ce serveur (seed, migration, suppression).
 */
export const DUREE_MEMOIRE_PARAMETRES_MS = 60_000;

/**
 * Service des paramètres système. Expose `getNumber` et `getString` utilisés
 * par les autres services pour récupérer la configuration métier (mise minimale,
 * pénalité, multiplicateur de prêt, etc.).
 */
@Injectable()
export class ParametreSystemeService {
  /** Valeurs gardées en mémoire (null : à relire en base). */
  private memoire: { valeurs: Map<string, string>; expireA: number } | null =
    null;
  /** Lecture en cours, partagée par les demandes simultanées. */
  private lecture: Promise<Map<string, string>> | null = null;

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
    const cree = await this.repo.manager.transaction(async (manager) => {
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
    this.oublierValeurs();
    return cree;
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
    const modifie = await this.repo.manager.transaction(async (manager) => {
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
    this.oublierValeurs();
    return modifie;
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

  /** À appeler après tout changement : la prochaine lecture se fait en base. */
  private oublierValeurs(): void {
    this.memoire = null;
    this.lecture = null;
  }

  /** Toutes les valeurs, en mémoire ou relues en base en une seule requête. */
  private lireValeurs(): Promise<Map<string, string>> {
    if (this.memoire && Date.now() < this.memoire.expireA) {
      return Promise.resolve(this.memoire.valeurs);
    }
    if (this.lecture) return this.lecture;

    const lecture = this.repo
      .find()
      .then((parametres) => {
        const valeurs = new Map(parametres.map((p) => [p.cle, p.valeur]));
        // Valeurs oubliées pendant la lecture : elles sont peut-être déjà
        // périmées, on ne les garde pas.
        if (this.lecture === lecture) {
          this.memoire = {
            valeurs,
            expireA: Date.now() + DUREE_MEMOIRE_PARAMETRES_MS,
          };
        }
        return valeurs;
      })
      .finally(() => {
        if (this.lecture === lecture) this.lecture = null;
      });
    this.lecture = lecture;
    return lecture;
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
    const texte = await this.getString(cle, _codePays);
    const valeur = Number(texte);
    if (Number.isNaN(valeur)) {
      throw new Error(
        `Le paramètre système « ${cle} » n'est pas numérique (valeur : « ${texte} »).`,
      );
    }
    return valeur;
  }

  /**
   * Renvoie la valeur (chaîne) d'un paramètre. Lève une erreur claire si la
   * clé est absente. `_codePays` : voir `getNumber`.
   */
  async getString(cle: string, _codePays?: string): Promise<string> {
    const valeur = (await this.lireValeurs()).get(cle);
    if (valeur === undefined) {
      throw new Error(`Paramètre système introuvable : « ${cle} ».`);
    }
    return valeur;
  }
}
