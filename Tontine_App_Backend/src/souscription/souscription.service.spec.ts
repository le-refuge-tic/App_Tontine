import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  SouscriptionService,
  verifierDateDepart,
} from './souscription.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Souscription } from './entities/souscription.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import {
  Regularite,
  StatutCycle,
  StatutJourCotisation,
  StatutSouscription,
} from '../common/enums';
import { fournisseurPaysServiceFaux } from '../pays/pays-service.faux';

// Tokens d'injection (cf. mock @nestjs/typeorm) : `${Entity.name}Repository`.
const SOUSCRIPTION_REPO_TOKEN = `${Souscription.name}Repository`;
const CYCLE_REPO_TOKEN = `${Cycle.name}Repository`;
const PORTEFEUILLE_REPO_TOKEN = `${Portefeuille.name}Repository`;

function makeSouscription(overrides: Partial<Souscription> = {}): Souscription {
  return Object.assign(new Souscription(), {
    id: 1,
    miseBase: 500,
    regularite: Regularite.JOUR,
    prochaineMiseBase: null,
    prochaineRegularite: null,
    dateDemarrage: '2026-11-15',
    statut: StatutSouscription.ACTIVE,
    membre: { id: 7 } as never,
    ...overrides,
  });
}

describe('SouscriptionService', () => {
  let service: SouscriptionService;

  const souscriptionRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => v),
    update: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
    manager: { transaction: jest.fn() },
  };

  /** Souscription renvoyée par la requête verrouillée de `lancerNouveauCycle`. */
  function brancherSouscriptionVerrouillee(valeur: Souscription | null) {
    const qb = {
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(valeur),
    };
    souscriptionRepo.createQueryBuilder.mockReturnValue(qb);
  }
  const cycleRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => v),
  };
  const portefeuilleRepo = {
    findOne: jest.fn(),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => v),
  };
  const parametres = {
    getNumber: jest.fn().mockResolvedValue(500),
  };

  // Faux manager de transaction : route getRepository vers les bons mocks.
  const fakeManager = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === Souscription) return souscriptionRepo;
      if (entity === Cycle) return cycleRepo;
      if (entity === Portefeuille) return portefeuilleRepo;
      return {};
    }),
    query: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    // Rétablissement des implémentations de base (resetAllMocks les efface).
    souscriptionRepo.manager.transaction.mockImplementation(
      (cb: (m: typeof fakeManager) => unknown) => cb(fakeManager),
    );
    fakeManager.getRepository.mockImplementation((entity: unknown) => {
      if (entity === Souscription) return souscriptionRepo;
      if (entity === Cycle) return cycleRepo;
      if (entity === Portefeuille) return portefeuilleRepo;
      return {};
    });
    fakeManager.query.mockResolvedValue(undefined);
    souscriptionRepo.create.mockImplementation((v: Record<string, unknown>) =>
      Object.assign(new Souscription(), v),
    );
    souscriptionRepo.save.mockImplementation((v: unknown) => v);
    portefeuilleRepo.create.mockImplementation((v: Record<string, unknown>) =>
      Object.assign(new Portefeuille(), v),
    );
    portefeuilleRepo.save.mockImplementation((v: unknown) => v);
    cycleRepo.create.mockImplementation((v: unknown) => v);
    cycleRepo.save.mockImplementation((v: unknown) => v);
    parametres.getNumber.mockResolvedValue(500);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        SouscriptionService,
        { provide: SOUSCRIPTION_REPO_TOKEN, useValue: souscriptionRepo },
        { provide: CYCLE_REPO_TOKEN, useValue: cycleRepo },
        { provide: PORTEFEUILLE_REPO_TOKEN, useValue: portefeuilleRepo },
        { provide: ParametreSystemeService, useValue: parametres },
      ],
    }).compile();
    service = module.get(SouscriptionService);
  });

  // ─── creerPourMembre ───────────────────────────────────────────────────────

  describe('creerPourMembre', () => {
    it('refuse si une souscription active existe déjà (409)', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());

      await expect(
        service.creerPourMembre(7, {
          miseBase: 500,
          regularite: Regularite.JOUR,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('refuse si la mise est inférieure à mise_minimale (400)', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(null); // pas d'active
      parametres.getNumber.mockResolvedValueOnce(500);

      await expect(
        service.creerPourMembre(7, {
          miseBase: 499,
          regularite: Regularite.JOUR,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lit la mise minimale dans les paramètres, sans valeur de secours', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(null);
      parametres.getNumber.mockRejectedValueOnce(
        new Error('Paramètre système introuvable : « mise_minimale ».'),
      );

      await expect(
        service.creerPourMembre(7, {
          miseBase: 500,
          regularite: Regularite.JOUR,
        }),
      ).rejects.toThrow('mise_minimale');
    });

    it('refuse un jour de départ dans le passé (400)', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(null);

      await expect(
        service.creerPourMembre(7, {
          miseBase: 500,
          regularite: Regularite.JOUR,
          dateDebut: '2000-01-01',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('crée la souscription, le portefeuille et génère le cycle 1', async () => {
      souscriptionRepo.findOne
        .mockResolvedValueOnce(null) // contrôle : pas d'active
        .mockResolvedValueOnce(makeSouscription({ id: 1 })); // rechargée par genererCycle
      portefeuilleRepo.findOne.mockResolvedValueOnce(null); // pas de portefeuille
      cycleRepo.find.mockResolvedValueOnce([]); // aucun cycle → numero 1

      const result = await service.creerPourMembre(7, {
        miseBase: 500,
        regularite: Regularite.JOUR,
      });

      // La souscription est sauvegardée…
      expect(souscriptionRepo.save).toHaveBeenCalled();
      // …le portefeuille est créé…
      expect(portefeuilleRepo.save).toHaveBeenCalled();
      // …et le cycle 1 est sauvegardé (cascade des jours).
      expect(cycleRepo.save).toHaveBeenCalled();
      expect(result).toBeInstanceOf(Souscription);
    });
  });

  // ─── creerCycle ───────────────────────────────────────────────────────────

  describe('creerCycle', () => {
    it('cycle du 15/01 au 14/02 : sur deux mois, 31 jours de cotisation', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([]); // premier cycle

      await service.creerCycle(
        1,
        '2027-01-15',
        '2027-01-15',
        fakeManager as never,
      );

      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.numero).toBe(1);
      expect(cycleSauve.dateDebut).toBe('2027-01-15');
      expect(cycleSauve.dateFin).toBe('2027-02-14');
      expect(cycleSauve.statut).toBe(StatutCycle.EN_COURS);
      expect(cycleSauve.fondsCaisseRetenu).toBe(500);

      const jours = cycleSauve.jourCotisations;
      expect(jours).toHaveLength(31);
      expect(jours[0].numeroJour).toBe(1);
      expect(jours[0].datePrevue).toBe('2027-01-15');
      expect(jours[17].datePrevue).toBe('2027-02-01');
      expect(jours[30].numeroJour).toBe(31);
      expect(jours[30].datePrevue).toBe('2027-02-14');
      expect(jours.reduce((t, j) => t + j.coefficient, 0)).toBe(31);
      expect(
        jours.every((j) => j.statut === StatutJourCotisation.A_PAYER),
      ).toBe(true);
    });

    it('départ le 31/01 : fin le 28/02, coefficients ramenés à 31', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([]);

      await service.creerCycle(
        1,
        '2027-01-31',
        '2027-01-31',
        fakeManager as never,
      );

      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.dateFin).toBe('2027-02-28');
      const jours = cycleSauve.jourCotisations;
      expect(jours).toHaveLength(29);
      expect(jours.reduce((t, j) => t + j.coefficient, 0)).toBe(31);
      expect(jours[28].montantDu).toBe(500 * jours[28].coefficient);
    });

    it('jour de départ futur : cycle « à venir »', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([]);

      await service.creerCycle(
        1,
        '2027-01-20',
        '2027-01-15',
        fakeManager as never,
      );

      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.statut).toBe(StatutCycle.A_VENIR);
    });

    it('applique prochaineMiseBase au cycle suivant et vide la demande', async () => {
      const souscription = makeSouscription({
        miseBase: 500,
        prochaineMiseBase: 1000,
      });
      souscriptionRepo.findOne.mockResolvedValueOnce(souscription);
      cycleRepo.find.mockResolvedValueOnce([
        { numero: 1, dateFin: '2027-02-14' } as Cycle,
      ]);

      await service.creerCycle(
        1,
        '2027-02-15',
        '2027-02-15',
        fakeManager as never,
      );

      expect(souscription.miseBase).toBe(1000);
      expect(souscription.prochaineMiseBase).toBeNull();
      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.numero).toBe(2);
      expect(cycleSauve.miseBase).toBe(1000);
      expect(cycleSauve.dateFin).toBe('2027-03-14');
      expect(cycleSauve.jourCotisations).toHaveLength(28);
    });
  });

  // ─── lancerNouveauCycle ───────────────────────────────────────────────────

  describe('lancerNouveauCycle', () => {
    // 10/12/2026 à midi au Bénin.
    beforeEach(() =>
      jest.useFakeTimers({ now: new Date('2026-12-10T11:00:00Z') }),
    );
    afterEach(() => jest.useRealTimers());

    const cycleEnCours = {
      id: 3,
      numero: 1,
      statut: StatutCycle.EN_COURS,
      dateFin: '2026-12-14',
    } as Cycle;

    it('404 sans souscription active', async () => {
      brancherSouscriptionVerrouillee(null);
      await expect(
        service.lancerNouveauCycle(7, { dateDebut: '2026-12-15' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('409 si un prochain cycle est déjà prévu', async () => {
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([
        cycleEnCours,
        { id: 4, statut: StatutCycle.A_VENIR } as Cycle,
      ]);
      await expect(
        service.lancerNouveauCycle(7, { dateDebut: '2026-12-15' }),
      ).rejects.toThrow(ConflictException);
    });

    it('refuse un départ avant le lendemain de la fin du cycle en cours', async () => {
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([cycleEnCours]);
      await expect(
        service.lancerNouveauCycle(7, { dateDebut: '2026-12-14' }),
      ).rejects.toThrow('avant le 2026-12-15');
    });

    it('accepte un départ jusqu’à 10 jours après la fin du cycle, même à plus de 30 jours', async () => {
      const finLointaine = { ...cycleEnCours, dateFin: '2027-01-08' };
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([finLointaine]);
      await expect(
        service.lancerNouveauCycle(7, { dateDebut: '2027-01-19' }),
      ).rejects.toThrow('au plus tard le 2027-01-18');

      cycleRepo.find
        .mockResolvedValueOnce([finLointaine])
        .mockResolvedValueOnce([{ numero: 1 } as Cycle]);
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      await expect(
        service.lancerNouveauCycle(7, { dateDebut: '2027-01-18' }),
      ).resolves.toMatchObject({ dateDebut: '2027-01-18' });
    });

    it('crée un cycle « à venir » au jour choisi, avec la nouvelle mise', async () => {
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find
        .mockResolvedValueOnce([cycleEnCours]) // cycles en cours / à venir
        .mockResolvedValueOnce([{ numero: 1 } as Cycle]); // numéro précédent
      souscriptionRepo.findOne.mockResolvedValueOnce(
        makeSouscription({ prochaineMiseBase: 1000 }),
      );

      await service.lancerNouveauCycle(7, {
        dateDebut: '2026-12-20',
        miseBase: 1000,
      });

      expect(souscriptionRepo.update).toHaveBeenCalledWith(1, {
        prochaineMiseBase: 1000,
      });
      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.numero).toBe(2);
      expect(cycleSauve.dateDebut).toBe('2026-12-20');
      expect(cycleSauve.dateFin).toBe('2027-01-19');
      expect(cycleSauve.statut).toBe(StatutCycle.A_VENIR);
      expect(cycleSauve.miseBase).toBe(1000);
    });

    it('sans cycle en cours (bouclé puis retiré) : peut commencer aujourd’hui', async () => {
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ numero: 1 } as Cycle]);
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());

      await service.lancerNouveauCycle(7, { dateDebut: '2026-12-10' });

      const cycleSauve = cycleRepo.save.mock.calls[0][0] as Cycle;
      expect(cycleSauve.statut).toBe(StatutCycle.EN_COURS);
    });

    it('refuse une nouvelle mise inférieure à mise_minimale', async () => {
      brancherSouscriptionVerrouillee(makeSouscription());
      cycleRepo.find.mockResolvedValueOnce([]);
      await expect(
        service.lancerNouveauCycle(7, {
          dateDebut: '2026-12-15',
          miseBase: 499,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('verifierDateDepart', () => {
    it('accepte une date entre « au plus tôt » et 30 jours après aujourd’hui', () => {
      expect(() =>
        verifierDateDepart('2026-12-15', '2026-12-10', '2026-12-10'),
      ).not.toThrow();
      expect(() =>
        verifierDateDepart('2027-01-09', '2026-12-10', '2026-12-10'),
      ).not.toThrow();
    });

    it('refuse une date impossible, trop tôt ou trop lointaine', () => {
      expect(() =>
        verifierDateDepart('2027-02-30', '2026-12-10', '2026-12-10'),
      ).toThrow('invalide');
      expect(() =>
        verifierDateDepart('2026-12-09', '2026-12-10', '2026-12-10'),
      ).toThrow(BadRequestException);
      expect(() =>
        verifierDateDepart('2027-01-10', '2026-12-10', '2026-12-10'),
      ).toThrow('au plus tard le 2027-01-09');
    });
  });

  // ─── trouverActive ────────────────────────────────────────────────────────

  it('trouverActive lève 404 si aucune souscription active', async () => {
    souscriptionRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.trouverActive(7)).rejects.toThrow(NotFoundException);
  });

  // ─── demanderChangement ───────────────────────────────────────────────────

  describe('demanderChangement', () => {
    it('remplit prochaineMiseBase sans toucher au cycle en cours', async () => {
      const souscription = makeSouscription({
        miseBase: 500,
        prochaineMiseBase: null,
      });
      souscriptionRepo.findOne.mockResolvedValueOnce(souscription);

      await service.demanderChangement(7, { miseBase: 1000 });

      // La mise actuelle est inchangée : seule la prochaine est fixée.
      expect(souscription.miseBase).toBe(500);
      expect(souscription.prochaineMiseBase).toBe(1000);
      expect(souscriptionRepo.save).toHaveBeenCalledWith(souscription);
    });

    it('refuse si aucune valeur fournie', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      await expect(service.demanderChangement(7, {})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('refuse une mise inférieure à mise_minimale', async () => {
      souscriptionRepo.findOne.mockResolvedValueOnce(makeSouscription());
      parametres.getNumber.mockResolvedValueOnce(500);
      await expect(
        service.demanderChangement(7, { miseBase: 499 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── regles ────────────────────────────────────────────────────────────────

  describe('regles', () => {
    it('renvoie la mise minimale lue dans les paramètres', async () => {
      parametres.getNumber.mockResolvedValueOnce(500);
      await expect(service.regles()).resolves.toEqual({ miseMinimale: 500 });
      expect(parametres.getNumber).toHaveBeenCalledWith('mise_minimale');
    });
  });
});
