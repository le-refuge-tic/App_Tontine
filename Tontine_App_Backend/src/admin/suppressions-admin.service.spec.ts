/**
 * Tests des suppressions admin : journal avec copie, refus des données payées,
 * paramètres indispensables protégés, refus de la base traduit en 409.
 */
import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { SuppressionsAdminService } from './suppressions-admin.service';
import { ActionAdmin, TypeActionAdmin } from './entities/action-admin.entity';
import { StatutJourCotisation } from '../common/enums';

const ADMIN_ID = 1;

/** Petit faux EntityManager piloté par test. */
function fabriqueContexte() {
  const etat = {
    entites: {} as Record<string, unknown>,
    jours: [] as Array<{
      numeroJour: number;
      statut: StatutJourCotisation;
      montantPaye: number;
    }>,
    ecrituresDuCycle: 0,
    erreurDelete: null as Error | null,
    supprimes: [] as Array<{ entite: string; id: unknown }>,
    journal: [] as ActionAdmin[],
  };
  const qbLecture = (resultat: () => unknown) => ({
    where: jest.fn().mockReturnThis(),
    getCount: jest.fn(() => Promise.resolve(resultat())),
    getMany: jest.fn(() => Promise.resolve(resultat())),
    delete: jest.fn().mockReturnThis(),
    execute: jest.fn(() => {
      etat.supprimes.push({ entite: 'JourCotisation', id: 'tous' });
      return Promise.resolve();
    }),
  });
  const manager = {
    getRepository: jest.fn((entite: { name: string }) => {
      if (entite.name === 'ActionAdmin') {
        return {
          create: (d: Partial<ActionAdmin>) => d,
          save: (a: ActionAdmin) => {
            etat.journal.push(a);
            return Promise.resolve(a);
          },
        };
      }
      return {
        findOne: jest.fn(() =>
          Promise.resolve(etat.entites[entite.name] ?? null),
        ),
        findOneBy: jest.fn(() =>
          Promise.resolve(etat.entites[entite.name] ?? null),
        ),
        delete: jest.fn((id: unknown) => {
          if (etat.erreurDelete) return Promise.reject(etat.erreurDelete);
          etat.supprimes.push({ entite: entite.name, id });
          return Promise.resolve();
        }),
        createQueryBuilder: jest.fn(() =>
          entite.name === 'EcritureComptable'
            ? qbLecture(() => etat.ecrituresDuCycle)
            : qbLecture(() => etat.jours),
        ),
      };
    }),
  };
  const dataSource = {
    transaction: jest.fn((cb: (m: unknown) => Promise<void>) => cb(manager)),
  };
  return { etat, dataSource };
}

describe('SuppressionsAdminService', () => {
  let service: SuppressionsAdminService;
  let ctx: ReturnType<typeof fabriqueContexte>;

  beforeEach(async () => {
    ctx = fabriqueContexte();
    const module = await Test.createTestingModule({
      providers: [
        SuppressionsAdminService,
        {
          provide: getRepositoryToken(ActionAdmin),
          useValue: { manager: ctx.dataSource },
        },
      ],
    }).compile();
    service = module.get(SuppressionsAdminService);
  });

  it('cycle sans paiement : supprime ses jours puis le cycle, et journalise une copie', async () => {
    ctx.etat.entites.Cycle = {
      id: 5,
      numero: 2,
      dateDebut: '2026-12-01',
      dateFin: '2026-12-31',
      statut: 'en_cours',
      souscription: { id: 3, membre: { id: 7 } },
    };
    ctx.etat.jours = [
      { numeroJour: 1, statut: StatutJourCotisation.A_PAYER, montantPaye: 0 },
    ];
    await service.supprimerCycle(ADMIN_ID, 5);
    expect(ctx.etat.supprimes).toEqual([
      { entite: 'JourCotisation', id: 'tous' },
      { entite: 'Cycle', id: 5 },
    ]);
    const ligne = ctx.etat.journal[0];
    expect(ligne.action).toBe(TypeActionAdmin.SUPPRIMER);
    expect(ligne.entite).toBe('cycle');
    expect(ligne.entiteId).toBe('5');
    expect(ligne.membreCible).toEqual({ id: 7 });
    expect(ligne.details).toMatchObject({ numero: 2, joursSupprimes: 1 });
  });

  it('cycle avec écritures au grand livre : 409, rien supprimé ni journalisé', async () => {
    ctx.etat.entites.Cycle = { id: 5, souscription: { membre: { id: 7 } } };
    ctx.etat.ecrituresDuCycle = 3;
    await expect(service.supprimerCycle(ADMIN_ID, 5)).rejects.toThrow(
      ConflictException,
    );
    expect(ctx.etat.supprimes).toHaveLength(0);
    expect(ctx.etat.journal).toHaveLength(0);
  });

  it('jour déjà payé : 422', async () => {
    ctx.etat.entites.JourCotisation = {
      id: 9,
      numeroJour: 4,
      statut: StatutJourCotisation.PAYE,
      montantPaye: 500,
      cycle: { id: 5, souscription: { membre: { id: 7 } } },
    };
    await expect(service.supprimerJour(ADMIN_ID, 9)).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('jour partiellement payé : 422 même si le statut est « à payer »', async () => {
    ctx.etat.entites.JourCotisation = {
      id: 9,
      numeroJour: 4,
      statut: StatutJourCotisation.A_PAYER,
      montantPaye: 100,
      cycle: null,
    };
    await expect(service.supprimerJour(ADMIN_ID, 9)).rejects.toThrow(
      UnprocessableEntityException,
    );
  });

  it('élément introuvable : 404', async () => {
    await expect(service.supprimerPret(ADMIN_ID, 42)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('refus de la base (clé étrangère) : traduit en 409', async () => {
    ctx.etat.entites.Pret = {
      id: 3,
      emprunteur: { id: 7 },
      montantTotal: 1000,
    };
    ctx.etat.erreurDelete = new QueryFailedError(
      'DELETE',
      [],
      Object.assign(new Error('fk'), { code: '23503' }),
    );
    await expect(service.supprimerPret(ADMIN_ID, 3)).rejects.toThrow(
      ConflictException,
    );
  });

  it('paramètre indispensable : suppression refusée', async () => {
    await expect(
      service.supprimerParametre(ADMIN_ID, 'penalite_retrait_cotisation'),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('paramètre ordinaire : supprimé et journalisé sans membre visé', async () => {
    ctx.etat.entites.ParametreSysteme = {
      cle: 'jours_par_mois',
      valeur: '31',
      description: 'x',
    };
    await service.supprimerParametre(ADMIN_ID, 'jours_par_mois');
    expect(ctx.etat.journal[0].membreCible).toBeNull();
    expect(ctx.etat.journal[0].entiteId).toBe('jours_par_mois');
    expect(ctx.etat.journal[0].details).toMatchObject({ valeur: '31' });
  });
});
