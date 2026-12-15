import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CycleService, rappelsDus } from './cycle.service';
import { SouscriptionService } from '../souscription/souscription.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Cycle } from './entities/cycle.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Notification } from '../notification/entities/notification.entity';
import {
  Regularite,
  StatutCycle,
  StatutJourCotisation,
  StatutSouscription,
  TypeNotification,
} from '../common/enums';
import {
  fournisseurPaysServiceFaux,
  PAYS_TEST,
  paysServiceFaux,
} from '../pays/pays-service.faux';

const CYCLE_REPO_TOKEN = `${Cycle.name}Repository`;
const JOUR_REPO_TOKEN = `${JourCotisation.name}Repository`;

/** Options de recherche passées à `cycleRepo.find` (forme simplifiée). */
interface OptionsFind {
  where: {
    statut?: StatutCycle;
    dateFin?: { value: string };
    rappelsEnvoyes?: unknown;
    souscription?: { membre?: { codePays: string } };
  };
}

/**
 * Branche `cycleRepo.find` selon la requête de la tâche horaire : cycles
 * échus, cycles « à venir » arrivés, candidats aux rappels.
 */
function brancherFind(
  repo: { find: jest.Mock },
  reponses: { echus?: Cycle[]; arrives?: Cycle[]; rappels?: Cycle[] },
): void {
  repo.find.mockImplementation((o: OptionsFind) => {
    if (o.where.statut === StatutCycle.A_VENIR) {
      return Promise.resolve(reponses.arrives ?? []);
    }
    if (o.where.rappelsEnvoyes !== undefined) {
      return Promise.resolve(reponses.rappels ?? []);
    }
    return Promise.resolve(reponses.echus ?? []);
  });
}

function cycleEchu(overrides: Partial<Cycle> = {}): Cycle {
  return Object.assign(new Cycle(), {
    id: 10,
    numero: 1,
    dateDebut: '2026-04-01',
    dateFin: '2026-04-30', // strictement avant aujourd'hui si on est en mai ou plus
    statut: StatutCycle.EN_COURS,
    souscription: { id: 5, statut: StatutSouscription.ACTIVE } as never,
    ...overrides,
  });
}

describe('CycleService', () => {
  let service: CycleService;

  // Chaîne de QueryBuilder pour la mise à jour des jours (clôture).
  const qbChain = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue(undefined),
  };

  const cycleRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn(),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => v),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(() => qbChain),
    manager: { transaction: jest.fn() },
  };
  const jourRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(() => qbChain),
  };
  const souscriptionService = {
    trouverActive: jest.fn(),
    lancerNouveauCycle: jest.fn(),
  };
  const notificationRepo = {
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => Promise.resolve(v)),
  };
  const parametres = { getNumber: jest.fn() };

  const fakeManager = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === Cycle) return cycleRepo;
      if (entity === JourCotisation) return jourRepo;
      if (entity === Notification) return notificationRepo;
      return {};
    }),
    query: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    // Rétablissement des implémentations de base (resetAllMocks les efface).
    cycleRepo.manager.transaction.mockImplementation(
      (cb: (m: typeof fakeManager) => unknown) => cb(fakeManager),
    );
    fakeManager.getRepository.mockImplementation((entity: unknown) => {
      if (entity === Cycle) return cycleRepo;
      if (entity === JourCotisation) return jourRepo;
      if (entity === Notification) return notificationRepo;
      return {};
    });
    notificationRepo.create.mockImplementation((v: unknown) => v);
    notificationRepo.save.mockImplementation((v: unknown) =>
      Promise.resolve(v),
    );
    parametres.getNumber.mockImplementation((cle: string) =>
      Promise.resolve(cle === 'rappel_fin_cycle_1' ? 5 : 2),
    );
    cycleRepo.find.mockResolvedValue([]);
    cycleRepo.count.mockResolvedValue(0);
    fakeManager.query.mockResolvedValue(undefined);
    cycleRepo.create.mockImplementation((v: unknown) => v);
    cycleRepo.save.mockImplementation((v: unknown) => v);
    cycleRepo.update.mockResolvedValue(undefined);
    cycleRepo.createQueryBuilder.mockImplementation(() => qbChain);
    jourRepo.createQueryBuilder.mockImplementation(() => qbChain);
    qbChain.update.mockReturnThis();
    qbChain.set.mockReturnThis();
    qbChain.where.mockReturnThis();
    qbChain.andWhere.mockReturnThis();
    qbChain.execute.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        CycleService,
        { provide: CYCLE_REPO_TOKEN, useValue: cycleRepo },
        { provide: JOUR_REPO_TOKEN, useValue: jourRepo },
        { provide: SouscriptionService, useValue: souscriptionService },
        { provide: ParametreSystemeService, useValue: parametres },
      ],
    }).compile();
    service = module.get(CycleService);
  });

  // ─── Clôture ──────────────────────────────────────────────────────────────

  describe('cloturerEchus', () => {
    afterEach(() => jest.useRealTimers());

    it('chaque pays est traité avec sa propre date locale (fuseau)', async () => {
      // 30 nov 23h30 UTC : déjà le 1er déc à Porto-Novo (UTC+1), encore le
      // 30 nov à Abidjan (UTC+0).
      jest.useFakeTimers({ now: new Date('2026-11-30T23:30:00Z') });
      const cote = { ...PAYS_TEST, code: 'CI', fuseau: 'Africa/Abidjan' };
      const espion = jest
        .spyOn(paysServiceFaux, 'listerTous')
        .mockResolvedValueOnce([PAYS_TEST, cote]);

      try {
        await service.cloturerEchus();
      } finally {
        espion.mockRestore();
      }

      const appels = (cycleRepo.find.mock.calls as [OptionsFind][]).filter(
        ([o]) =>
          o.where.statut === StatutCycle.EN_COURS &&
          o.where.rappelsEnvoyes === undefined,
      );
      const parPays = appels.map(([o]) => [
        o.where.souscription?.membre?.codePays,
        o.where.dateFin?.value,
      ]);
      expect(parPays).toEqual([
        ['BJ', '2026-12-01'],
        ['CI', '2026-11-30'],
      ]);
    });

    it('passe les jours « à payer » à « perdu » et clôture le cycle', async () => {
      brancherFind(cycleRepo, { echus: [cycleEchu()] });

      const resume = await service.cloturerEchus();

      expect(resume.cyclesClotures).toBe(1);
      expect(qbChain.set).toHaveBeenCalledWith({
        statut: StatutJourCotisation.PERDU,
      });
      expect(qbChain.execute).toHaveBeenCalled();
      expect(cycleRepo.update).toHaveBeenCalledWith(10, {
        statut: StatutCycle.TERMINE,
      });
    });

    it('ne crée plus aucun cycle automatiquement (décision du 14/12/2026)', async () => {
      brancherFind(cycleRepo, { echus: [cycleEchu()] });

      await service.cloturerEchus();

      expect(cycleRepo.save).not.toHaveBeenCalled();
      expect(souscriptionService.lancerNouveauCycle).not.toHaveBeenCalled();
    });

    it('active les cycles « à venir » dont le jour de départ est arrivé', async () => {
      brancherFind(cycleRepo, {
        arrives: [cycleEchu({ id: 20, statut: StatutCycle.A_VENIR })],
      });

      const resume = await service.cloturerEchus();

      expect(resume.cyclesActives).toBe(1);
      expect(cycleRepo.update).toHaveBeenCalledWith(
        { id: expect.objectContaining({ value: [20] }) as unknown },
        { statut: StatutCycle.EN_COURS },
      );
    });

    describe('rappels « nouveau cycle ? »', () => {
      // 10/12/2026 à midi au Bénin.
      beforeEach(() =>
        jest.useFakeTimers({ now: new Date('2026-12-10T11:00:00Z') }),
      );

      function candidat(dateFin: string, rappelsEnvoyes: number): Cycle {
        return cycleEchu({
          id: 30,
          dateFin,
          rappelsEnvoyes,
          souscription: { id: 5, membre: { id: 7 } } as never,
        });
      }

      it('premier rappel 5 jours avant la fin', async () => {
        brancherFind(cycleRepo, { rappels: [candidat('2026-12-15', 0)] });

        const resume = await service.cloturerEchus();

        expect(resume.rappelsEnvoyes).toBe(1);
        expect(notificationRepo.save).toHaveBeenCalledWith(
          expect.objectContaining({
            type: TypeNotification.FIN_CYCLE,
            membre: { id: 7 },
            message: expect.stringContaining('15/12/2026') as unknown,
          }),
        );
        expect(cycleRepo.update).toHaveBeenCalledWith(30, {
          rappelsEnvoyes: 1,
        });
      });

      it('pas de rappel en double le lendemain', async () => {
        brancherFind(cycleRepo, { rappels: [candidat('2026-12-14', 1)] });

        const resume = await service.cloturerEchus();

        expect(resume.rappelsEnvoyes).toBe(0);
        expect(notificationRepo.save).not.toHaveBeenCalled();
      });

      it('second rappel 2 jours avant la fin', async () => {
        brancherFind(cycleRepo, { rappels: [candidat('2026-12-12', 1)] });

        await service.cloturerEchus();

        expect(notificationRepo.save).toHaveBeenCalledTimes(1);
        expect(cycleRepo.update).toHaveBeenCalledWith(30, {
          rappelsEnvoyes: 2,
        });
      });

      it('aucun rappel si le membre a déjà lancé son prochain cycle', async () => {
        brancherFind(cycleRepo, { rappels: [candidat('2026-12-15', 0)] });
        cycleRepo.count.mockResolvedValue(1);

        const resume = await service.cloturerEchus();

        expect(resume.rappelsEnvoyes).toBe(0);
        expect(notificationRepo.save).not.toHaveBeenCalled();
      });
    });
  });

  describe('rappelsDus', () => {
    it('compte les délais atteints, dans n’importe quel ordre', () => {
      expect(rappelsDus(6, [5, 2])).toBe(0);
      expect(rappelsDus(5, [5, 2])).toBe(1);
      expect(rappelsDus(3, [2, 5])).toBe(1);
      expect(rappelsDus(2, [5, 2])).toBe(2);
      expect(rappelsDus(0, [5, 2])).toBe(2);
    });
  });

  // ─── Jours payables (retard dans le cycle ou paiement en avance) ──────────

  describe('verifierJoursPayables', () => {
    function jour(overrides: Partial<JourCotisation>): JourCotisation {
      return Object.assign(new JourCotisation(), {
        id: 1,
        numeroJour: 1,
        datePrevue: '2026-12-15',
        montantDu: 500,
        montantPaye: 0,
        statut: StatutJourCotisation.A_PAYER,
        cycle: {
          statut: StatutCycle.EN_COURS,
          souscription: { membre: { id: 7 } },
        } as never,
        ...overrides,
      });
    }

    it('refuse un jour appartenant à un autre membre (404, jamais 403)', async () => {
      jourRepo.find.mockResolvedValueOnce([
        jour({
          cycle: {
            statut: StatutCycle.EN_COURS,
            souscription: { membre: { id: 999 } },
          } as never,
        }),
      ]);

      await expect(service.verifierJoursPayables([1], 7)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuse un jour d’un cycle terminé (plus de rattrapage)', async () => {
      jourRepo.find.mockResolvedValueOnce([
        jour({
          statut: StatutJourCotisation.PERDU,
          cycle: {
            statut: StatutCycle.TERMINE,
            souscription: { membre: { id: 7 } },
          } as never,
        }),
      ]);

      await expect(service.verifierJoursPayables([1], 7)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('refuse un jour déjà payé', async () => {
      jourRepo.find.mockResolvedValueOnce([
        jour({ montantPaye: 500, statut: StatutJourCotisation.PAYE }),
      ]);

      await expect(service.verifierJoursPayables([1], 7)).rejects.toThrow(
        'pas à payer',
      );
    });

    it('accepte des jours passés et à venir du cycle en cours (avance) et calcule le total', async () => {
      jourRepo.find.mockResolvedValueOnce([
        jour({ id: 3, datePrevue: '2020-01-03', montantDu: 500 }),
        jour({ id: 4, datePrevue: '2999-01-04', montantDu: 1000 }),
      ]);

      const resultat = await service.verifierJoursPayables([3, 4], 7);

      expect(resultat.jours).toHaveLength(2);
      expect(resultat.total).toBe(1500);
    });

    it('404 si un jour demandé n’existe pas', async () => {
      jourRepo.find.mockResolvedValueOnce([jour({ id: 3 })]);

      await expect(service.verifierJoursPayables([3, 4], 7)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── Isolation entre membres ──────────────────────────────────────────────

  describe('findOne (isolation)', () => {
    it('un membre ne peut pas lire le cycle d’un autre (404)', async () => {
      cycleRepo.findOne.mockResolvedValueOnce(
        Object.assign(new Cycle(), {
          id: 10,
          souscription: { membre: { id: 999 } } as never,
        }),
      );

      await expect(service.findOne(10, 7)).rejects.toThrow(NotFoundException);
    });

    it('renvoie le cycle s’il appartient au membre', async () => {
      cycleRepo.findOne.mockResolvedValueOnce(
        Object.assign(new Cycle(), {
          id: 10,
          numero: 1,
          regularite: Regularite.JOUR,
          souscription: { membre: { id: 7 } } as never,
        }),
      );

      const cycle = await service.findOne(10, 7);
      expect(cycle.id).toBe(10);
    });
  });
});
