import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  LessThan,
  LessThanOrEqual,
  Repository,
} from 'typeorm';
import { Cycle } from './entities/cycle.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Notification } from '../notification/entities/notification.entity';
import { SouscriptionService } from '../souscription/souscription.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import {
  StatutCycle,
  StatutJourCotisation,
  StatutSouscription,
  TypeNotification,
} from '../common/enums';
import {
  ajouterJours,
  dateLocaleISO,
  ecartJours,
} from '../common/utils/dates.util';
import { PaysService } from '../pays/pays.service';
import {
  calculerProchaineEcheance,
  estCycleBoucle,
} from '../common/utils/cycle.util';
import { NouveauCycleDto } from './dto/nouveau-cycle.dto';

/** Clé (bigint) du verrou advisory PostgreSQL protégeant la clôture des cycles. */
const CLE_ADVISORY_CLOTURE = 0x7c7c; // 31868 — verrou global du job de clôture

/** Résumé d'une exécution de la tâche horaire des cycles. */
export interface ResumeCloture {
  cyclesClotures: number;
  cyclesActives: number;
  rappelsEnvoyes: number;
}

/**
 * Nombre de rappels « nouveau cycle ? » dus pour un cycle qui se termine dans
 * `joursRestants` jours, selon les deux délais `rappel_fin_cycle_1` et
 * `rappel_fin_cycle_2` (dans n'importe quel ordre) : 0, 1 ou 2.
 */
export function rappelsDus(
  joursRestants: number,
  delais: [number, number],
): number {
  return delais.filter((d) => joursRestants <= d).length;
}

/** Date AAAA-MM-JJ au format JJ/MM/AAAA (messages aux membres). */
function dateFr(iso: string): string {
  return iso.split('-').reverse().join('/');
}

@Injectable()
export class CycleService {
  private readonly logger = new Logger(CycleService.name);

  constructor(
    @InjectRepository(Cycle) private readonly cycleRepo: Repository<Cycle>,
    @InjectRepository(JourCotisation)
    private readonly jourRepo: Repository<JourCotisation>,
    private readonly souscriptions: SouscriptionService,
    private readonly paysService: PaysService,
    private readonly parametres: ParametreSystemeService,
  ) {}

  findAll(membreId?: number): Promise<Cycle[]> {
    return membreId !== undefined
      ? this.cycleRepo.find({
          where: { souscription: { membre: { id: membreId } } },
        })
      : this.cycleRepo.find();
  }

  async findOne(id: number, membreId?: number): Promise<Cycle> {
    const cycle = await this.cycleRepo.findOne({
      where: { id },
      relations: { souscription: { membre: true } },
    });
    if (!cycle) throw new NotFoundException(`Cycle introuvable : ${id}.`);
    if (membreId !== undefined && cycle.souscription.membre.id !== membreId) {
      throw new NotFoundException(`Cycle introuvable : ${id}.`);
    }
    return cycle;
  }

  /**
   * Cycle en cours du membre connecté, avec ses jours et la prochaine échéance.
   * 404 propre s'il n'y a pas de souscription active ou aucun cycle en cours.
   */
  async enCours(membreId: number) {
    // Lectures indépendantes, lancées en même temps : chaque aller-retour vers
    // la base compte. `trouverActive` lève le 404 sans souscription active.
    const [, cycle, fuseau, joursRappel] = await Promise.all([
      this.souscriptions.trouverActive(membreId),
      this.cycleRepo.findOne({
        where: {
          souscription: {
            membre: { id: membreId },
            statut: StatutSouscription.ACTIVE,
          },
          statut: StatutCycle.EN_COURS,
        },
        relations: { jourCotisations: true },
        order: { numero: 'DESC' },
      }),
      this.paysService.fuseauDuMembre(membreId),
      this.lireDelaisRappel(),
    ]);
    if (!cycle) {
      throw new NotFoundException("Aucun cycle en cours pour l'instant.");
    }

    const jours = (cycle.jourCotisations ?? [])
      .slice()
      .sort((a, b) => a.numeroJour - b.numeroJour)
      .map((j) => ({
        id: j.id,
        numeroJour: j.numeroJour,
        datePrevue: j.datePrevue,
        coefficient: j.coefficient,
        montantDu: j.montantDu,
        montantPaye: j.montantPaye,
        statut: j.statut,
      }));

    const prochaineEcheance = calculerProchaineEcheance(
      cycle.jourCotisations ?? [],
      cycle.regularite,
      dateLocaleISO(fuseau),
    );

    return {
      id: cycle.id,
      numero: cycle.numero,
      miseBase: cycle.miseBase,
      regularite: cycle.regularite,
      dateDebut: cycle.dateDebut,
      dateFin: cycle.dateFin,
      statut: cycle.statut,
      fondsCaisseRetenu: cycle.fondsCaisseRetenu,
      /** Vrai si les 31 jours sont payés : retrait sans pénalité. */
      estBoucle: estCycleBoucle(cycle.jourCotisations ?? []),
      /**
       * Délais des rappels « nouveau cycle ? » (jours avant la fin), lus dans
       * les paramètres : le mobile programme ses notifications avec.
       */
      joursRappel,
      jours,
      prochaineEcheance,
    };
  }

  /**
   * Prochain cycle déjà lancé par le membre (statut « à venir »), ou `null`.
   * Sert au mobile à savoir s'il faut proposer un nouveau cycle.
   */
  async prochain(membreId: number) {
    const [, cycle] = await Promise.all([
      this.souscriptions.trouverActive(membreId),
      this.cycleRepo.findOne({
        where: {
          souscription: {
            membre: { id: membreId },
            statut: StatutSouscription.ACTIVE,
          },
          statut: StatutCycle.A_VENIR,
        },
      }),
    ]);
    if (!cycle) return null;
    return {
      id: cycle.id,
      numero: cycle.numero,
      miseBase: cycle.miseBase,
      dateDebut: cycle.dateDebut,
      dateFin: cycle.dateFin,
      statut: cycle.statut,
    };
  }

  /** Lance le cycle suivant du membre (voir `SouscriptionService`). */
  async lancerNouveau(membreId: number, dto: NouveauCycleDto) {
    const cycle = await this.souscriptions.lancerNouveauCycle(membreId, dto);
    return {
      id: cycle.id,
      numero: cycle.numero,
      miseBase: cycle.miseBase,
      dateDebut: cycle.dateDebut,
      dateFin: cycle.dateFin,
      statut: cycle.statut,
    };
  }

  /**
   * Vérifie qu'un ensemble de jours est payable par le membre connecté et
   * calcule le total à payer côté serveur (décisions du 14/12/2026).
   *
   * Payables : jours « à payer » du cycle EN COURS du membre — en retard dans
   * ce cycle, du jour, ou à venir (paiement en avance). Plus de rattrapage :
   * les jours d'un cycle terminé sont perdus.
   */
  async verifierJoursPayables(
    jourIds: number[],
    membreId: number,
  ): Promise<{ jours: JourCotisation[]; total: number }> {
    const jours = await this.jourRepo.find({
      where: { id: In(jourIds) },
      relations: { cycle: { souscription: { membre: true } } },
    });
    if (jours.length !== new Set(jourIds).size) {
      throw new NotFoundException(
        'Un ou plusieurs jours de cotisation sont introuvables.',
      );
    }

    for (const jour of jours) {
      if (jour.cycle.souscription.membre.id !== membreId) {
        // Jamais 403 : on ne révèle pas l'existence d'un jour d'autrui.
        throw new NotFoundException(
          'Un ou plusieurs jours de cotisation sont introuvables.',
        );
      }
      if (jour.cycle.statut !== StatutCycle.EN_COURS) {
        throw new BadRequestException(
          'Seuls les jours du cycle en cours peuvent être payés.',
        );
      }
      if (jour.statut !== StatutJourCotisation.A_PAYER) {
        throw new BadRequestException(
          `Le jour ${jour.numeroJour} n'est pas à payer (déjà payé ou perdu).`,
        );
      }
    }

    const total = jours.reduce((s, j) => s + (j.montantDu - j.montantPaye), 0);
    return { jours, total };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  Clôture automatique
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Tâche planifiée toutes les heures (à hh:05). Les pays n'ont pas tous le
   * même fuseau : chaque pays voit son minuit à une heure UTC différente.
   * À chaque passage, pour chaque pays (date locale) : clôture des cycles
   * échus, activation des cycles « à venir » arrivés, rappels « nouveau
   * cycle ? ». Aucun cycle n'est plus créé automatiquement (14/12/2026).
   */
  @Cron('5 * * * *', {
    name: 'cloture-cycles-echus',
    waitForCompletion: true,
  })
  async tacheClotureQuotidienne(): Promise<void> {
    try {
      const resume = await this.cloturerEchus();
      if (
        resume.cyclesClotures + resume.cyclesActives + resume.rappelsEnvoyes >
        0
      ) {
        this.logger.log(
          `Cycles : ${resume.cyclesClotures} clôturé(s), ${resume.cyclesActives} activé(s), ${resume.rappelsEnvoyes} rappel(s) envoyé(s).`,
        );
      }
    } catch (erreur: unknown) {
      this.logger.error(
        `Échec de la tâche des cycles : ${(erreur as Error).message}`,
      );
    }
  }

  /**
   * Pour chaque pays, à sa date locale :
   * 1. clôture les cycles « en cours » dont la date de fin est passée (jours
   *    non payés → « perdu », définitivement) ;
   * 2. passe « en cours » les cycles « à venir » dont le jour de départ est
   *    arrivé ;
   * 3. envoie les rappels « nouveau cycle ? » (`rappel_fin_cycle_1` et
   *    `rappel_fin_cycle_2` jours avant la fin) aux membres qui n'ont pas
   *    encore lancé leur cycle suivant.
   *
   * Idempotent : un verrou advisory PostgreSQL (transactionnel) empêche deux
   * exécutions concurrentes, et `rappels_envoyes` évite les rappels en double.
   */
  async cloturerEchus(): Promise<ResumeCloture> {
    // Tous les pays, même fermés aux inscriptions : leurs membres existants
    // ont des cycles à clôturer.
    const tousPays = await this.paysService.listerTous();
    const delais = await this.lireDelaisRappel();
    const resume: ResumeCloture = {
      cyclesClotures: 0,
      cyclesActives: 0,
      rappelsEnvoyes: 0,
    };

    await this.cycleRepo.manager.transaction(async (manager) => {
      // Verrou global du job : une seule exécution à la fois, même en double cron.
      await manager.query('SELECT pg_advisory_xact_lock($1)', [
        CLE_ADVISORY_CLOTURE,
      ]);

      for (const pays of tousPays) {
        const aujourdhui = dateLocaleISO(pays.fuseau);
        const cRepo = manager.getRepository(Cycle);
        const duPays = { membre: { codePays: pays.code } };

        // 1. Clôture des cycles échus.
        const echus = await cRepo.find({
          where: {
            statut: StatutCycle.EN_COURS,
            dateFin: LessThan(aujourdhui),
            souscription: duPays,
          },
        });
        for (const cycle of echus) {
          await this.cloturerCycleEnCours(cycle, manager);
        }
        resume.cyclesClotures += echus.length;

        // 2. Activation des cycles « à venir » arrivés.
        const arrives = await cRepo.find({
          where: {
            statut: StatutCycle.A_VENIR,
            dateDebut: LessThanOrEqual(aujourdhui),
            souscription: duPays,
          },
        });
        if (arrives.length > 0) {
          await cRepo.update(
            { id: In(arrives.map((c) => c.id)) },
            { statut: StatutCycle.EN_COURS },
          );
        }
        resume.cyclesActives += arrives.length;

        // 3. Rappels « nouveau cycle ? ».
        resume.rappelsEnvoyes += await this.envoyerRappelsFinCycle(
          pays.code,
          aujourdhui,
          delais,
          manager,
        );
      }
    });

    return resume;
  }

  /** Délais des deux rappels « nouveau cycle ? » (`ParametreSysteme`). */
  private async lireDelaisRappel(): Promise<[number, number]> {
    return [
      await this.parametres.getNumber('rappel_fin_cycle_1'),
      await this.parametres.getNumber('rappel_fin_cycle_2'),
    ];
  }

  /**
   * Envoie au plus un rappel par cycle et par passage (notification dans
   * l'application). Rien si le membre a déjà un cycle « à venir ».
   */
  private async envoyerRappelsFinCycle(
    codePays: string,
    aujourdhui: string,
    delais: [number, number],
    manager: EntityManager,
  ): Promise<number> {
    const cRepo = manager.getRepository(Cycle);
    const candidats = await cRepo.find({
      where: {
        statut: StatutCycle.EN_COURS,
        dateFin: LessThanOrEqual(ajouterJours(aujourdhui, Math.max(...delais))),
        rappelsEnvoyes: LessThan(delais.length),
        souscription: {
          statut: StatutSouscription.ACTIVE,
          membre: { codePays },
        },
      },
      relations: { souscription: { membre: true } },
    });

    let envoyes = 0;
    for (const cycle of candidats) {
      const dus = rappelsDus(ecartJours(aujourdhui, cycle.dateFin), delais);
      if (dus <= cycle.rappelsEnvoyes) continue;

      const dejaLance = await cRepo.count({
        where: {
          souscription: { id: cycle.souscription.id },
          statut: StatutCycle.A_VENIR,
        },
      });
      if (dejaLance > 0) continue;

      await manager.getRepository(Notification).save(
        manager.getRepository(Notification).create({
          type: TypeNotification.FIN_CYCLE,
          message: `Votre cycle se termine le ${dateFr(cycle.dateFin)}. Voulez-vous commencer un nouveau cycle ?`,
          lue: false,
          membre: { id: cycle.souscription.membre.id },
        }),
      );
      await cRepo.update(cycle.id, { rappelsEnvoyes: dus });
      envoyes += 1;
    }
    return envoyes;
  }

  /**
   * Clôture un cycle « en cours » : passe son statut à « terminé » et tous ses
   * jours « à payer » à « perdu » (les jours payés le restent).
   */
  private async cloturerCycleEnCours(
    cycle: Cycle,
    manager: EntityManager,
  ): Promise<void> {
    await manager
      .getRepository(JourCotisation)
      .createQueryBuilder()
      .update()
      .set({
        statut: StatutJourCotisation.PERDU,
      })
      .where('cycle_id = :cycleId', { cycleId: cycle.id })
      .andWhere('statut = :statut', { statut: StatutJourCotisation.A_PAYER })
      .execute();
    await manager
      .getRepository(Cycle)
      .update(cycle.id, { statut: StatutCycle.TERMINE });
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  CRUD admin (inchangé)
  // ─────────────────────────────────────────────────────────────────────────

  async create(
    dto: import('./dto/create-cycle.dto').CreateCycleDto,
  ): Promise<Cycle> {
    const cycle = this.cycleRepo.create({
      numero: dto.numero,
      miseBase: dto.miseBase,
      regularite: dto.regularite,
      dateDebut: dto.dateDebut,
      dateFin: dto.dateFin,
      fondsCaisseRetenu: dto.fondsCaisseRetenu,
      souscription: { id: dto.souscriptionId },
    });
    return this.cycleRepo.save(cycle);
  }

  async update(
    id: number,
    dto: import('./dto/update-cycle.dto').UpdateCycleDto,
    membreId?: number,
  ): Promise<Cycle> {
    await this.findOne(id, membreId);
    await this.cycleRepo.update(id, dto);
    return this.findOne(id);
  }
}
