import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ParametreSystemeService } from './parametre-systeme.service';
import { ParametreSysteme } from './entities/parametre-systeme.entity';
import {
  ActionAdmin,
  TypeActionAdmin,
} from '../admin/entities/action-admin.entity';

const PARAM_REPO_TOKEN = `${ParametreSysteme.name}Repository`;
const ADMIN_ID = 1;

describe('ParametreSystemeService (administration)', () => {
  let service: ParametreSystemeService;

  const journalRepo = {
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => Promise.resolve(v)),
  };
  const paramRepoTx = {
    save: jest.fn((v: unknown) => Promise.resolve(v)),
  };
  const manager = {
    getRepository: jest.fn((entite: unknown) =>
      entite === ActionAdmin ? journalRepo : paramRepoTx,
    ),
  };
  const repo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    manager: { transaction: jest.fn() },
  };

  const miseMinimale = (): ParametreSysteme =>
    Object.assign(new ParametreSysteme(), {
      cle: 'mise_minimale',
      valeur: '500',
      description: 'Mise minimale',
    });

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => unknown) => await cb(manager),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParametreSystemeService,
        { provide: PARAM_REPO_TOKEN, useValue: repo },
      ],
    }).compile();
    service = module.get(ParametreSystemeService);
  });

  it('findAll : joint la règle de saisie et signale les paramètres sans effet', async () => {
    repo.find.mockResolvedValue([
      miseMinimale(),
      { cle: 'jours_par_mois', valeur: '31', description: null },
      { cle: 'inconnu', valeur: 'x', description: null },
    ]);
    const [mise, jours, inconnu] = await service.findAll();
    expect(mise).toMatchObject({
      valeur: '500',
      regle: { nature: 'entier', min: 1, max: 10_000_000 },
      sansEffet: false,
    });
    expect(jours.sansEffet).toBe(true);
    expect(inconnu).toMatchObject({ regle: null, sansEffet: false });
  });

  describe('update', () => {
    it('enregistre la valeur normalisée et journalise avant/après', async () => {
      repo.findOneBy.mockResolvedValue(miseMinimale());

      const resultat = await service.update(ADMIN_ID, 'mise_minimale', {
        valeur: '1000',
      });

      expect(resultat.valeur).toBe('1000');
      expect(paramRepoTx.save).toHaveBeenCalledWith(
        expect.objectContaining({ cle: 'mise_minimale', valeur: '1000' }),
      );
      expect(journalRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          admin: { id: ADMIN_ID },
          action: TypeActionAdmin.MODIFIER_PARAMETRE,
          entite: 'parametre_systeme',
          entiteId: 'mise_minimale',
          details: {
            avant: { valeur: '500', description: 'Mise minimale' },
            apres: { valeur: '1000', description: 'Mise minimale' },
          },
        }),
      );
    });

    it('refuse une valeur invalide sans rien enregistrer (400)', async () => {
      repo.findOneBy.mockResolvedValue(miseMinimale());

      await expect(
        service.update(ADMIN_ID, 'mise_minimale', { valeur: 'abc' }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.manager.transaction).not.toHaveBeenCalled();
      expect(journalRepo.save).not.toHaveBeenCalled();
    });

    it('refuse un corps vide (400)', async () => {
      await expect(
        service.update(ADMIN_ID, 'mise_minimale', {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('404 si le paramètre n’existe pas', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(
        service.update(ADMIN_ID, 'inconnu', { valeur: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('ne journalise rien si rien ne change', async () => {
      repo.findOneBy.mockResolvedValue(miseMinimale());

      await service.update(ADMIN_ID, 'mise_minimale', { valeur: '0500' });

      expect(repo.manager.transaction).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('crée et journalise un nouveau paramètre', async () => {
      repo.findOneBy.mockResolvedValue(null);

      await service.create(ADMIN_ID, {
        cle: 'nouveau_parametre',
        valeur: 'oui',
      });

      expect(paramRepoTx.save).toHaveBeenCalledWith({
        cle: 'nouveau_parametre',
        valeur: 'oui',
        description: null,
      });
      expect(journalRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          action: TypeActionAdmin.CREER_PARAMETRE,
          entiteId: 'nouveau_parametre',
        }),
      );
    });

    it('refuse une clé existante au lieu de l’écraser (409)', async () => {
      repo.findOneBy.mockResolvedValue(miseMinimale());

      await expect(
        service.create(ADMIN_ID, { cle: 'mise_minimale', valeur: '1' }),
      ).rejects.toThrow(ConflictException);
      expect(paramRepoTx.save).not.toHaveBeenCalled();
    });

    it('contrôle la valeur d’un paramètre connu', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await expect(
        service.create(ADMIN_ID, {
          cle: 'penalite_retrait_cotisation',
          valeur: '150',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
