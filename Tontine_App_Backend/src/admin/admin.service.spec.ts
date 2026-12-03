/**
 * Tests unitaires du module admin minimal : actions journalisées, garde-fous
 * (compte admin, soi-même, clôture), mot de passe temporaire, protection par rôle.
 */
import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { AdminService, genererMotDePasseTemporaire } from './admin.service';
import { AdminController } from './admin.controller';
import { ActionAdmin, TypeActionAdmin } from './entities/action-admin.entity';
import { Membre } from '../membre/entities/membre.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { JetonRafraichissementService } from '../jeton-rafraichissement/jeton-rafraichissement.service';
import { Role, StatutMembre } from '../common/enums';
import { ROLES_KEY } from '../common/decorators/roles.decorator';

const ADMIN_ID = 1;

function fabriqueMembre(overrides: Partial<Membre> = {}): Membre {
  return Object.assign(new Membre(), {
    id: 7,
    nom: 'Koffi Test',
    phone: '2290197000000',
    role: Role.MEMBRE,
    statut: StatutMembre.ACTIF,
    tentativesConnexionEchouees: 3,
    connexionBloqueeJusqua: new Date(),
    tentativesCodeRetraitEchouees: 3,
    codeRetraitBloqueJusqua: new Date(),
    ...overrides,
  });
}

describe('AdminService', () => {
  let service: AdminService;
  let cible: Membre | null;
  let portefeuille: Partial<Portefeuille> | null;
  let transactionsEnAttente: number;
  let membreUpdate: jest.Mock;
  let journal: ActionAdmin[];
  let revoquerTous: jest.Mock;

  beforeEach(async () => {
    cible = fabriqueMembre();
    portefeuille = { soldeCotisation: 0, soldeEpargne: 0, soldeBloque: 0 };
    transactionsEnAttente = 0;
    membreUpdate = jest.fn().mockResolvedValue(undefined);
    journal = [];
    revoquerTous = jest.fn().mockResolvedValue(undefined);

    const manager = {
      getRepository: jest.fn((entite: { name: string }) => {
        switch (entite.name) {
          case 'Membre':
            return {
              findOneBy: jest.fn(() => Promise.resolve(cible)),
              update: membreUpdate,
            };
          case 'ActionAdmin':
            return {
              create: jest.fn((d: Partial<ActionAdmin>) => d),
              save: jest.fn((a: ActionAdmin) => {
                journal.push(a);
                return Promise.resolve(a);
              }),
            };
          case 'Portefeuille':
            return {
              createQueryBuilder: () => ({
                where: jest.fn().mockReturnThis(),
                getOne: () => Promise.resolve(portefeuille),
              }),
            };
          case 'Transaction':
            return {
              createQueryBuilder: () => ({
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getCount: () => Promise.resolve(transactionsEnAttente),
              }),
            };
          default:
            return {};
        }
      }),
    };
    const membreRepo = {
      manager: {
        ...manager,
        transaction: jest.fn((cb: (m: unknown) => Promise<void>) =>
          cb(manager),
        ),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: getRepositoryToken(Membre), useValue: membreRepo },
        { provide: getRepositoryToken(Transaction), useValue: {} },
        {
          provide: JetonRafraichissementService,
          useValue: { revoquerTousPourMembre: revoquerTous },
        },
        { provide: ConfigService, useValue: { get: () => 4 } },
      ],
    }).compile();
    service = module.get(AdminService);
  });

  it('debloquer : remet les compteurs à zéro et journalise', async () => {
    await service.debloquer(ADMIN_ID, 7);
    expect(membreUpdate).toHaveBeenCalledWith(7, {
      tentativesConnexionEchouees: 0,
      connexionBloqueeJusqua: null,
      tentativesCodeRetraitEchouees: 0,
      codeRetraitBloqueJusqua: null,
    });
    expect(journal).toHaveLength(1);
    expect(journal[0].action).toBe(TypeActionAdmin.DEBLOQUER);
    expect(journal[0].admin).toEqual({ id: ADMIN_ID });
  });

  it('debloquer : autorisé sur un compte admin', async () => {
    cible = fabriqueMembre({ role: Role.ADMIN });
    await expect(service.debloquer(ADMIN_ID, 7)).resolves.toBeDefined();
  });

  it('404 si le membre visé n’existe pas', async () => {
    cible = null;
    await expect(service.debloquer(ADMIN_ID, 99)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('reinitialiserMotDePasse : hash du mot de passe temporaire, sessions fermées, secret non journalisé', async () => {
    const { motDePasseTemporaire } = await service.reinitialiserMotDePasse(
      ADMIN_ID,
      7,
    );
    const appels = membreUpdate.mock.calls as [number, { password: string }][];
    const champs = appels[0][1];
    expect(champs.password).not.toBe(motDePasseTemporaire);
    expect(await bcrypt.compare(motDePasseTemporaire, champs.password)).toBe(
      true,
    );
    expect(revoquerTous).toHaveBeenCalledWith(7);
    expect(JSON.stringify(journal)).not.toContain(motDePasseTemporaire);
  });

  it('reinitialiserCodeRetrait : efface le code et ses compteurs', async () => {
    await service.reinitialiserCodeRetrait(ADMIN_ID, 7);
    expect(membreUpdate).toHaveBeenCalledWith(7, {
      codeRetrait: null,
      tentativesCodeRetraitEchouees: 0,
      codeRetraitBloqueJusqua: null,
    });
    expect(journal[0].action).toBe(TypeActionAdmin.REINITIALISER_CODE_RETRAIT);
  });

  it('refuse de réinitialiser un compte administrateur', async () => {
    cible = fabriqueMembre({ role: Role.ADMIN });
    await expect(service.reinitialiserMotDePasse(ADMIN_ID, 7)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.reinitialiserCodeRetrait(ADMIN_ID, 7)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('changerStatut : suspension journalisée avec motif et sessions fermées', async () => {
    await service.changerStatut(ADMIN_ID, 7, {
      statut: StatutMembre.SUSPENDU,
      motif: 'Fraude suspectée',
    });
    expect(membreUpdate).toHaveBeenCalledWith(7, {
      statut: StatutMembre.SUSPENDU,
    });
    expect(journal[0].details).toEqual({
      ancien: StatutMembre.ACTIF,
      nouveau: StatutMembre.SUSPENDU,
      motif: 'Fraude suspectée',
    });
    expect(revoquerTous).toHaveBeenCalledWith(7);
  });

  it('changerStatut : réactivation sans fermer les sessions', async () => {
    cible = fabriqueMembre({ statut: StatutMembre.SUSPENDU });
    await service.changerStatut(ADMIN_ID, 7, { statut: StatutMembre.ACTIF });
    expect(revoquerTous).not.toHaveBeenCalled();
  });

  it('un admin ne peut pas changer son propre statut', async () => {
    await expect(
      service.changerStatut(ADMIN_ID, ADMIN_ID, {
        statut: StatutMembre.SUSPENDU,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('clôture : possible avec soldes à zéro et rien en attente', async () => {
    await service.changerStatut(ADMIN_ID, 7, { statut: StatutMembre.CLOTURE });
    expect(membreUpdate).toHaveBeenCalledWith(7, {
      statut: StatutMembre.CLOTURE,
    });
  });

  it('clôture : refusée s’il reste de l’argent', async () => {
    portefeuille = { soldeCotisation: 0, soldeEpargne: 1500, soldeBloque: 0 };
    await expect(
      service.changerStatut(ADMIN_ID, 7, { statut: StatutMembre.CLOTURE }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(membreUpdate).not.toHaveBeenCalled();
    expect(journal).toHaveLength(0);
  });

  it('clôture : refusée si une transaction est en attente', async () => {
    transactionsEnAttente = 1;
    await expect(
      service.changerStatut(ADMIN_ID, 7, { statut: StatutMembre.CLOTURE }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('un compte clôturé ne change plus de statut', async () => {
    cible = fabriqueMembre({ statut: StatutMembre.CLOTURE });
    await expect(
      service.changerStatut(ADMIN_ID, 7, { statut: StatutMembre.ACTIF }),
    ).rejects.toThrow(UnprocessableEntityException);
  });
});

describe('genererMotDePasseTemporaire', () => {
  it('10 caractères, au moins une lettre et un chiffre, différents à chaque appel', () => {
    const mots = Array.from({ length: 50 }, () =>
      genererMotDePasseTemporaire(),
    );
    for (const m of mots) {
      expect(m).toHaveLength(10);
      expect(m).toMatch(/[a-zA-Z]/);
      expect(m).toMatch(/\d/);
      expect(m).not.toMatch(/[0O1lI]/);
    }
    expect(new Set(mots).size).toBe(mots.length);
  });
});

describe('AdminController', () => {
  it('toutes les routes exigent le rôle admin', () => {
    const roles = new Reflector().get<Role[]>(ROLES_KEY, AdminController);
    expect(roles).toEqual([Role.ADMIN]);
  });
});
