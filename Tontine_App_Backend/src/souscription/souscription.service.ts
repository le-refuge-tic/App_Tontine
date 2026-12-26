import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { StatutCycle, StatutSouscription } from '../common/enums';
import { Souscription } from './entities/souscription.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { CreerSouscriptionDto } from './dto/creer-souscription.dto';
import { DemanderChangementDto } from './dto/demander-changement.dto';
import { UpdateSouscriptionDto } from './dto/update-souscription.dto';
import { NouveauCycleDto } from '../cycle/dto/nouveau-cycle.dto';
import {
  ajouterJours,
  calculerDateFinCycle,
  dateLocaleISO,
} from '../common/utils/dates.util';
import { construireCycle } from '../common/utils/cycle.util';
import { PaysService } from '../pays/pays.service';

@Injectable()
export class SouscriptionService {
  constructor(
    @InjectRepository(Souscription)
    private readonly souscriptionRepo: Repository<Souscription>,
    @InjectRepository(Cycle) private readonly cycleRepo: Repository<Cycle>,
    @InjectRepository(Portefeuille)
    private readonly portefeuilleRepo: Repository<Portefeuille>,
    private readonly parametres: ParametreSystemeService,
    private readonly paysService: PaysService,
  ) {}

  /**
   * Liste les souscriptions. Si membreId est fourni, filtre sur ce membre.
   * Un membre ne voit que les siennes ; l'admin voit tout (membreId absent).
   */
  findAll(membreId?: number): Promise<Souscription[]> {
    return membreId !== undefined
      ? this.souscriptionRepo.find({ where: { membre: { id: membreId } } })
      : this.souscriptionRepo.find();
  }

  /**
   * Renvoie une souscription. Si membreId est fourni, vérifie l'appartenance
   * et lève un 404 (jamais 403) si elle n'appartient pas au membre.
   */
  async findOne(id: number, membreId?: number): Promise<Souscription> {
    const souscription = await this.souscriptionRepo.findOne({
      where: { id },
      relations: { membre: true },
    });
    if (!souscription)
      throw new NotFoundException(`Souscription introuvable : ${id}.`);
    if (membreId !== undefined && souscription.membre.id !== membreId) {
      throw new NotFoundException(`Souscription introuvable : ${id}.`);
    }
    return souscription;
  }

  /** Renvoie la souscription active du membre (404 si aucune). */
  async trouverActive(membreId: number): Promise<Souscription> {
    const active = await this.souscriptionRepo.findOne({
      where: { membre: { id: membreId }, statut: StatutSouscription.ACTIVE },
    });
    if (!active) {
      throw new NotFoundException("Vous n'avez pas de souscription active.");
    }
    return active;
  }

  async update(
    id: number,
    dto: UpdateSouscriptionDto,
    membreId?: number,
  ): Promise<Souscription> {
    await this.findOne(id, membreId);
    await this.souscriptionRepo.update(id, dto);
    return this.findOne(id);
  }

  /**
   * Mise minimale, lue dans `ParametreSysteme` (paramètre indispensable :
   * aucun chiffre de secours écrit dans le code).
   */
  lireMiseMinimale(): Promise<number> {
    return this.parametres.getNumber('mise_minimale');
  }

  /**
   * Règles de saisie de la mise, pour le mobile (`GET /souscriptions/regles`).
   * Le mobile n'écrit aucune limite en dur : il affiche celles du serveur.
   */
  async regles(): Promise<{ miseMinimale: number }> {
    return { miseMinimale: await this.lireMiseMinimale() };
  }

  /**
   * Crée une souscription pour le membre connecté, son portefeuille s'il
   * n'existe pas, puis le premier cycle (au jour de départ choisi) et ses
   * jours — le tout dans une seule transaction de base de données.
   *
   * Refuse si une souscription active existe déjà (409), si la mise est
   * inférieure à `mise_minimale` ou si le jour de départ est hors limites (400).
   */
  async creerPourMembre(
    membreId: number,
    dto: CreerSouscriptionDto,
  ): Promise<Souscription> {
    return this.souscriptionRepo.manager.transaction(async (manager) => {
      // ---- Contrôles préalables (hors écriture) ----
      const active = await manager.getRepository(Souscription).findOne({
        where: { membre: { id: membreId }, statut: StatutSouscription.ACTIVE },
      });
      if (active) {
        throw new ConflictException('Vous avez déjà une souscription active.');
      }

      await this.verifierMise(membreId, dto.miseBase);

      const aujourdhui = dateLocaleISO(
        await this.paysService.fuseauDuMembre(membreId),
      );
      const dateDemarrage = dto.dateDebut ?? aujourdhui;
      verifierDateDepart(dateDemarrage, aujourdhui, aujourdhui);

      // ---- Création de la souscription ----
      const sRepo = manager.getRepository(Souscription);
      const souscription = sRepo.create({
        miseBase: dto.miseBase,
        regularite: dto.regularite,
        dateDemarrage,
        statut: StatutSouscription.ACTIVE,
        prochaineMiseBase: null,
        prochaineRegularite: null,
        membre: { id: membreId },
      });
      const saved = await sRepo.save(souscription);

      // ---- Portefeuille s'il n'existe pas déjà ----
      const pRepo = manager.getRepository(Portefeuille);
      const portefeuilleExistant = await pRepo.findOne({
        where: { membre: { id: membreId } },
      });
      if (!portefeuilleExistant) {
        await pRepo.save(
          pRepo.create({
            soldeCotisation: 0,
            soldeEpargne: 0,
            soldeBloque: 0,
            membre: { id: membreId },
          }),
        );
      }

      // ---- Premier cycle et ses jours ----
      await this.creerCycle(saved.id, dateDemarrage, aujourdhui, manager);

      return saved;
    });
  }

  /**
   * Demande un changement de mise et/ou de régularité sur la souscription active
   * du membre. Remplit `prochaineMiseBase` et/ou `prochaineRegularite` : aucun
   * effet sur le cycle en cours, appliqué à l'ouverture du cycle suivant.
   */
  async demanderChangement(
    membreId: number,
    dto: DemanderChangementDto,
  ): Promise<Souscription> {
    const souscription = await this.trouverActive(membreId);
    if (dto.miseBase === undefined && dto.regularite === undefined) {
      throw new BadRequestException(
        'Au moins une valeur (mise ou régularité) doit être fournie.',
      );
    }

    if (dto.miseBase !== undefined) {
      await this.verifierMise(membreId, dto.miseBase);
      souscription.prochaineMiseBase = dto.miseBase;
    }
    if (dto.regularite !== undefined) {
      souscription.prochaineRegularite = dto.regularite;
    }
    return this.souscriptionRepo.save(souscription);
  }

  /**
   * Lance le cycle suivant du membre (`POST /cycles/nouveau`, décision du
   * 14/12/2026 : plus de génération automatique, le membre choisit son jour
   * de départ et peut changer de mise).
   *
   * - 404 sans souscription active ; 409 si un cycle « à venir » existe déjà.
   * - Jour de départ : au plus tôt le lendemain de la fin du cycle en cours
   *   (aujourd'hui sans cycle en cours), au plus tard 30 jours après aujourd'hui
   *   ou 10 jours après la fin du cycle en cours (la plus lointaine des deux).
   */
  async lancerNouveauCycle(
    membreId: number,
    dto: NouveauCycleDto,
  ): Promise<Cycle> {
    return this.souscriptionRepo.manager.transaction(async (manager) => {
      // Verrou sur la souscription : deux demandes simultanées ne créent
      // pas deux cycles.
      const souscription = await manager
        .getRepository(Souscription)
        .createQueryBuilder('s')
        .setLock('pessimistic_write')
        .where('s.membre_id = :membreId', { membreId })
        .andWhere('s.statut = :statut', {
          statut: StatutSouscription.ACTIVE,
        })
        .getOne();
      if (!souscription) {
        throw new NotFoundException("Vous n'avez pas de souscription active.");
      }

      const cycles = await manager.getRepository(Cycle).find({
        where: {
          souscription: { id: souscription.id },
          statut: In([StatutCycle.EN_COURS, StatutCycle.A_VENIR]),
        },
      });
      if (cycles.some((c) => c.statut === StatutCycle.A_VENIR)) {
        throw new ConflictException('Vous avez déjà un prochain cycle prévu.');
      }

      const aujourdhui = dateLocaleISO(
        await this.paysService.fuseauDuMembre(membreId),
      );
      const enCours = cycles.find((c) => c.statut === StatutCycle.EN_COURS);
      const auPlusTot = enCours ? ajouterJours(enCours.dateFin, 1) : aujourdhui;
      const auPlusTard = [
        ajouterJours(aujourdhui, DELAI_MAX_DEPART_JOURS),
        enCours
          ? ajouterJours(enCours.dateFin, DELAI_APRES_FIN_CYCLE_JOURS)
          : aujourdhui,
      ].sort()[1];
      verifierDateDepart(dto.dateDebut, aujourdhui, auPlusTot, auPlusTard);

      if (dto.miseBase !== undefined) {
        await this.verifierMise(membreId, dto.miseBase);
        await manager
          .getRepository(Souscription)
          .update(souscription.id, { prochaineMiseBase: dto.miseBase });
      }

      return this.creerCycle(
        souscription.id,
        dto.dateDebut,
        aujourdhui,
        manager,
      );
    });
  }

  /**
   * Crée un cycle d'une souscription, du `dateDebut` à la veille du même jour
   * le mois suivant (`calculerDateFinCycle`), avec ses jours.
   *
   * - Applique le changement demandé (`prochaineMiseBase` /
   *   `prochaineRegularite`) puis le vide : mise et régularité sont figées à
   *   l'ouverture du cycle.
   * - `numero` = rang du cycle (précédent + 1, ou 1 pour le premier).
   * - Statut `en_cours` si le cycle commence aujourd'hui (ou avant), sinon
   *   `a_venir` (la tâche horaire l'active le jour venu).
   * - `fondsCaisseRetenu` = `miseBase` (prélevé au premier dépôt du cycle).
   *
   * Les dates sont contrôlées par l'appelant. Idempotent par la contrainte
   * unique `(souscription, numero)`.
   */
  async creerCycle(
    souscriptionId: number,
    dateDebut: string,
    aujourdhui: string,
    manager: EntityManager,
  ): Promise<Cycle> {
    const sRepo = manager.getRepository(Souscription);
    const cRepo = manager.getRepository(Cycle);

    const souscription = await sRepo.findOne({
      where: { id: souscriptionId },
      relations: { membre: true },
    });
    if (!souscription) {
      throw new NotFoundException(
        `Souscription introuvable : ${souscriptionId}.`,
      );
    }

    // ---- Application du changement demandé (fige la mise/régularité) ----
    let modifiee = false;
    if (souscription.prochaineMiseBase !== null) {
      souscription.miseBase = souscription.prochaineMiseBase;
      souscription.prochaineMiseBase = null;
      modifiee = true;
    }
    if (souscription.prochaineRegularite !== null) {
      souscription.regularite = souscription.prochaineRegularite;
      souscription.prochaineRegularite = null;
      modifiee = true;
    }
    if (modifiee) {
      await sRepo.save(souscription);
    }

    const precedents = await cRepo.find({
      where: { souscription: { id: souscriptionId } },
      order: { numero: 'DESC' },
      take: 1,
    });
    const numero = precedents.length ? precedents[0].numero + 1 : 1;

    const cycle = construireCycle({
      souscription,
      numero,
      dateDebut,
      dateFin: calculerDateFinCycle(dateDebut),
      miseBase: souscription.miseBase,
      regularite: souscription.regularite,
      statut:
        dateDebut <= aujourdhui ? StatutCycle.EN_COURS : StatutCycle.A_VENIR,
    });
    return cRepo.save(cycle);
  }

  /** Refuse (400) une mise inférieure à `mise_minimale`. */
  private async verifierMise(membreId: number, mise: number): Promise<void> {
    // Décision du 12/12/2026 : tout entier >= mise_minimale (pas seulement des multiples).
    const miseMinimale = await this.lireMiseMinimale();
    if (mise < miseMinimale) {
      const { symboleDevise } = await this.paysService.duMembre(membreId);
      throw new BadRequestException(
        `La mise de base doit être supérieure ou égale à ${miseMinimale} ${symboleDevise}.`,
      );
    }
  }
}

/** Nombre de jours maximum entre aujourd'hui et le jour de départ d'un cycle. */
export const DELAI_MAX_DEPART_JOURS = 30;

/**
 * Cycle suivant : le départ est aussi possible jusqu'à ce nombre de jours après
 * la fin du cycle en cours, même au-delà de `DELAI_MAX_DEPART_JOURS` (demande
 * de Pédro du 26/12/2026).
 */
export const DELAI_APRES_FIN_CYCLE_JOURS = 10;

/**
 * Vérifie un jour de départ de cycle (400 sinon) : date réelle, pas avant
 * `auPlusTot`, ni après `auPlusTard` (par défaut `DELAI_MAX_DEPART_JOURS` jours
 * après aujourd'hui).
 */
export function verifierDateDepart(
  dateDebut: string,
  aujourdhui: string,
  auPlusTot: string,
  auPlusTard = ajouterJours(aujourdhui, DELAI_MAX_DEPART_JOURS),
): void {
  if (ajouterJours(dateDebut, 0) !== dateDebut) {
    throw new BadRequestException(`Date de départ invalide : ${dateDebut}.`);
  }
  if (dateDebut < auPlusTot) {
    throw new BadRequestException(
      `Le cycle ne peut pas commencer avant le ${auPlusTot}.`,
    );
  }
  if (dateDebut > auPlusTard) {
    throw new BadRequestException(
      `Le cycle doit commencer au plus tard le ${auPlusTard}.`,
    );
  }
}
