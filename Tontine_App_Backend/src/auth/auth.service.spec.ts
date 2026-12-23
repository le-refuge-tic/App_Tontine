/**
 * Tests unitaires d'AuthService.
 *
 * Stratégie d'injection : on injecte les mocks en utilisant directement les
 * classes (Membre, Portefeuille) comme tokens, via useValue.
 * On n'importe PAS getRepositoryToken (qui force le chargement de @nestjs/typeorm
 * ESM dans ts-jest CJS). AuthService reçoit ses dépendances via le contaîner
 * NestJS sans que Jest ait besoin de résoudre ce module ESM.
 */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { RetraitService } from '../retrait/retrait.service';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { JetonRafraichissementService } from '../jeton-rafraichissement/jeton-rafraichissement.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Membre } from '../membre/entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { JetonRafraichissement } from '../jeton-rafraichissement/entities/jeton-rafraichissement.entity';
import { Role, StatutMembre } from '../common/enums';
import { fournisseurPaysServiceFaux } from '../pays/pays-service.faux';
import { DocumentsLegauxService } from '../documents-legaux/documents-legaux.service';
import { TypeDocumentLegal } from '../documents-legaux/types-document';

// ─── Tokens TypeORM (injectés sans importer @nestjs/typeorm) ─────────────────
// NestJS génère ses tokens sous la forme `EntityMetadataToken_<EntityName>`.
// Pour les tests unitaires, on peut aussi passer la classe directement.
const MEMBRE_REPO_TOKEN = `${Membre.name}Repository` as const;
const PORTEFEUILLE_REPO_TOKEN = `${Portefeuille.name}Repository` as const;
const JETON_REPO_TOKEN = `${JetonRafraichissement.name}Repository` as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ROUNDS = 4; // Tours réduits pour accélérer les tests

async function fabriqueMembre(
  overrides: Partial<Membre> & {
    passwordBrut?: string;
    codeBrut?: string;
  } = {},
): Promise<Membre> {
  const { passwordBrut = 'Password1', codeBrut, ...rest } = overrides;
  const m = Object.assign(new Membre(), {
    id: 1,
    nom: 'Alice',
    phone: '97000000',
    password: await bcrypt.hash(passwordBrut, ROUNDS),
    codeRetrait: codeBrut ? await bcrypt.hash(codeBrut, ROUNDS) : null,
    role: Role.MEMBRE,
    statut: StatutMembre.ACTIF,
    tentativesConnexionEchouees: 0,
    connexionBloqueeJusqua: null,
    tentativesCodeRetraitEchouees: 0,
    codeRetraitBloqueJusqua: null,
    ...rest,
  });
  return m;
}

/** Crée un mock de QueryBuilder retournant le membre fourni. */
function qb(membre: Membre | null) {
  return {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(membre),
  };
}

// ─── Setup ───────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  // Mocks bruts (pas de types NestJS dépendant d'ESM)
  const membreRepoMock = {
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
    update: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn(),
    manager: {
      transaction: jest.fn(),
      // Lecture de l'état KYC (`lireEtatKyc`) : aucun dossier.
      getRepository: jest.fn(() => ({
        createQueryBuilder: () => {
          const qbKyc = {
            where: () => qbKyc,
            orderBy: () => qbKyc,
            addOrderBy: () => qbKyc,
            getOne: () => Promise.resolve(null),
          };
          return qbKyc;
        },
      })),
    },
  };

  const portefeuilleRepoMock = {
    create: jest.fn(),
    save: jest.fn(),
  };

  const jetonRepoMock = {
    findOne: jest.fn(),
  };

  const jetonServiceMock: Partial<JetonRafraichissementService> = {
    hash: jest.fn((s: string) => `${s}_hash`),
    creer: jest.fn().mockResolvedValue(undefined),
    trouverActif: jest.fn(),
    revoquer: jest.fn().mockResolvedValue(undefined),
    revoquerTousPourMembre: jest.fn().mockResolvedValue(undefined),
    supprimerTousPourMembre: jest.fn().mockResolvedValue(undefined),
    purgerExpires: jest.fn().mockResolvedValue(undefined),
  };

  const parametresMock: Partial<ParametreSystemeService> = {
    getNumber: jest.fn().mockImplementation((cle: string) => {
      const valeurs: Record<string, number> = {
        max_tentatives_connexion: 5,
        duree_blocage_connexion_minutes: 15,
        max_tentatives_code_retrait: 3,
        duree_blocage_code_retrait_minutes: 30,
      };
      return Promise.resolve(valeurs[cle] ?? 5);
    }),
  };

  const documentsLegauxMock = {
    verifierVersions: jest.fn(),
    enregistrerAcceptations: jest.fn().mockResolvedValue(undefined),
    documentsAAccepter: jest.fn().mockResolvedValue([]),
    accepter: jest.fn().mockResolvedValue(undefined),
  };

  const jwtServiceMock = {
    sign: jest.fn().mockReturnValue('access.token.mock'),
  };

  const configServiceMock = {
    get: jest.fn().mockImplementation((key: string) => {
      const vals: Record<string, string | number> = {
        'bcrypt.rounds': ROUNDS,
        'jwt.accessExpiresIn': '15m',
        'jwt.refreshExpiresInDays': 30,
        'jwt.retraitExpiresIn': '5m',
      };
      return vals[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    // Réinitialise le mock du manager pour qu'il puisse être configuré par test
    membreRepoMock.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => unknown) =>
        await cb({
          getRepository: jest.fn().mockImplementation((entity: unknown) => {
            if (entity === Membre) return membreRepoMock;
            if (entity === Portefeuille) return portefeuilleRepoMock;
            return {};
          }),
        }),
    );

    portefeuilleRepoMock.create.mockImplementation((v: unknown) => v);
    portefeuilleRepoMock.save.mockImplementation((v: unknown) =>
      Promise.resolve(v),
    );
    membreRepoMock.findOneBy.mockResolvedValue(null);
    membreRepoMock.existsBy.mockResolvedValue(false);

    // Accès au repo privé via le service (détection de vol)
    // On expose le repo mock directement sur le service après création.
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        AuthService,
        { provide: MEMBRE_REPO_TOKEN, useValue: membreRepoMock },
        { provide: PORTEFEUILLE_REPO_TOKEN, useValue: portefeuilleRepoMock },
        { provide: JETON_REPO_TOKEN, useValue: jetonRepoMock },
        { provide: JetonRafraichissementService, useValue: jetonServiceMock },
        { provide: JwtService, useValue: jwtServiceMock },
        { provide: ConfigService, useValue: configServiceMock },
        { provide: ParametreSystemeService, useValue: parametresMock },
        { provide: DocumentsLegauxService, useValue: documentsLegauxMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    // Expose le repo pour les tests de détection de vol
    (jetonServiceMock as { repo?: unknown }).repo = jetonRepoMock;
  });

  // ─── inscrire ────────────────────────────────────────────────────────────

  describe('inscrire', () => {
    it('refuse un numéro qui n’a pas la longueur du pays (400)', async () => {
      await expect(
        service.inscrire({
          nom: 'Test',
          phone: '12345',
          password: 'Password1',
          codeRetrait: '73914',
          codePays: 'BJ',
          versionCgu: '1',
          versionConfidentialite: '1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuse si les textes acceptés ne sont plus en vigueur, sans rien créer', async () => {
      documentsLegauxMock.verifierVersions.mockImplementationOnce(() => {
        throw new BadRequestException('Les conditions ont changé.');
      });

      await expect(
        service.inscrire({
          nom: 'Test',
          phone: '0197000000',
          password: 'Password1',
          codeRetrait: '73914',
          codePays: 'BJ',
          versionCgu: '0',
          versionConfidentialite: '1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(membreRepoMock.manager.transaction).not.toHaveBeenCalled();
    });

    it('enregistre l’acceptation des textes dans la transaction de l’inscription', async () => {
      const cree = await fabriqueMembre({ id: 42 });
      const mRepo = {
        create: jest.fn().mockReturnValue(cree),
        save: jest.fn().mockResolvedValue(cree),
      };
      const manager = {
        getRepository: jest.fn((entity: unknown) =>
          entity === Membre ? mRepo : portefeuilleRepoMock,
        ),
      };
      membreRepoMock.manager.transaction.mockImplementationOnce(
        async (cb: (m: unknown) => unknown) => await cb(manager),
      );

      const resultat = await service.inscrire({
        nom: 'Test',
        phone: '0197000000',
        password: 'Password1',
        codeRetrait: '73914',
        codePays: 'BJ',
        versionCgu: '1',
        versionConfidentialite: '1',
      });

      expect(resultat.membre).toBe(cree);
      const { codeRetrait } = (
        mRepo.create.mock.calls as [{ codeRetrait: string }][]
      )[0][0];
      expect(await bcrypt.compare('73914', codeRetrait)).toBe(true);
      expect(documentsLegauxMock.verifierVersions).toHaveBeenCalled();
      expect(documentsLegauxMock.enregistrerAcceptations).toHaveBeenCalledWith(
        manager,
        42,
      );
    });
  });

  describe('inscrire : refus', () => {
    const dto = {
      nom: 'Test',
      phone: '0197000000',
      password: 'Password1',
      codeRetrait: '73914',
      codePays: 'BJ',
      versionCgu: '1',
      versionConfidentialite: '1',
    };

    it('refuse un code de retrait trop simple (400), sans rien créer', async () => {
      await expect(
        service.inscrire({ ...dto, codeRetrait: '12345' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(membreRepoMock.manager.transaction).not.toHaveBeenCalled();
    });

    it('refuse un numéro déjà inscrit (409), sans rien créer', async () => {
      membreRepoMock.existsBy.mockResolvedValue(true);
      await expect(service.inscrire(dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(membreRepoMock.existsBy).toHaveBeenCalledWith({
        phone: '2290197000000',
      });
      expect(membreRepoMock.manager.transaction).not.toHaveBeenCalled();
    });
  });

  describe('verifierNumero', () => {
    it('accepte un numéro libre, sans rien créer', async () => {
      await expect(
        service.verifierNumero({ phone: '0197000000', codePays: 'BJ' }),
      ).resolves.toBeUndefined();
      expect(membreRepoMock.existsBy).toHaveBeenCalledWith({
        phone: '2290197000000',
      });
      expect(membreRepoMock.manager.transaction).not.toHaveBeenCalled();
    });

    it('refuse un numéro déjà inscrit (409)', async () => {
      membreRepoMock.existsBy.mockResolvedValue(true);
      await expect(
        service.verifierNumero({ phone: '0197000000', codePays: 'BJ' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuse un numéro de mauvaise longueur (400)', async () => {
      await expect(
        service.verifierNumero({ phone: '01970000', codePays: 'BJ' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  // ─── profil (GET /auth/moi) ──────────────────────────────────────────────

  describe('profil', () => {
    it('ajoute les textes légaux à accepter', async () => {
      const membre = await fabriqueMembre({ id: 7 });
      (
        membreRepoMock as typeof membreRepoMock & { findOne?: jest.Mock }
      ).findOne = jest.fn().mockResolvedValue(membre);
      documentsLegauxMock.documentsAAccepter.mockResolvedValueOnce([
        TypeDocumentLegal.CGU,
      ]);

      const profil = await service.profil(7);

      expect(profil.documentsAAccepter).toEqual([TypeDocumentLegal.CGU]);
      expect(documentsLegauxMock.documentsAAccepter).toHaveBeenCalledWith(7);
      expect(profil.codeRetraitDefini).toBe(false);
      expect(profil.kyc.statut).toBe('a_faire');
    });

    it('dit si le membre a un code de retrait', async () => {
      const membre = await fabriqueMembre({ id: 7 });
      (
        membreRepoMock as typeof membreRepoMock & { findOne?: jest.Mock }
      ).findOne = jest.fn().mockResolvedValue(membre);
      membreRepoMock.existsBy.mockResolvedValue(true);

      expect((await service.profil(7)).codeRetraitDefini).toBe(true);
    });
  });

  // ─── seConnecter ─────────────────────────────────────────────────────────

  describe('seConnecter', () => {
    it('renvoie membre + tokens avec les bons identifiants', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));
      (
        membreRepoMock as typeof membreRepoMock & { create?: jest.Mock }
      ).create = jest.fn().mockReturnValue(membre);
      (membreRepoMock as typeof membreRepoMock & { save?: jest.Mock }).save =
        jest.fn().mockResolvedValue(membre);

      const result = await service.seConnecter({
        phone: '97000000',
        password: 'Password1',
      });

      expect(result.membre).toBe(membre);
      expect(result.accessToken).toBe('access.token.mock');
      expect(result.refreshToken).toBeTruthy();
      expect(jetonServiceMock.creer).toHaveBeenCalledTimes(1);
      expect(membreRepoMock.update).toHaveBeenCalledWith(
        membre.id,
        expect.objectContaining({
          tentativesConnexionEchouees: 0,
          connexionBloqueeJusqua: null,
        }),
      );
    });

    it('refuse un membre quand le rôle admin est exigé, sans ouvrir de session', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.seConnecter(
          { phone: '97000000', password: 'Password1' },
          { roleExige: Role.ADMIN },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(jetonServiceMock.creer).not.toHaveBeenCalled();
    });

    it('applique la durée de session demandée (admin : 8 h)', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        role: Role.ADMIN,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));
      const dureeMs = 8 * 60 * 60 * 1000;

      await service.seConnecter(
        { phone: '97000000', password: 'Password1' },
        { roleExige: Role.ADMIN, dureeMs },
      );

      const [, , expireLe] = (jetonServiceMock.creer as jest.Mock).mock
        .calls[0] as [number, string, Date];
      const ecart = expireLe.getTime() - Date.now();
      expect(ecart).toBeGreaterThan(dureeMs - 10_000);
      expect(ecart).toBeLessThanOrEqual(dureeMs);
    });

    it('renvoie "Identifiants invalides" si le password est incorrect', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'CorrectPass1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.seConnecter({ phone: '97000000', password: 'MauvaisPass1' }),
      ).rejects.toThrow('Identifiants invalides.');
    });

    it('renvoie "Identifiants invalides" si le phone est inconnu (anti-énumération)', async () => {
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(null));

      await expect(
        service.seConnecter({ phone: '99999999', password: 'Password1' }),
      ).rejects.toThrow('Identifiants invalides.');

      // Aucune mise à jour du compteur si le membre est absent
      expect(membreRepoMock.update).not.toHaveBeenCalled();
    });

    it('incrémente le compteur à chaque échec', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'CorrectPass1',
        tentativesConnexionEchouees: 2,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.seConnecter({ phone: '97000000', password: 'Mauvais1' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(membreRepoMock.update).toHaveBeenCalledWith(
        membre.id,
        expect.objectContaining({ tentativesConnexionEchouees: 3 }),
      );
    });

    it('bloque après 5 échecs (5ème tentative déclenche le blocage)', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'CorrectPass1',
        tentativesConnexionEchouees: 4,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.seConnecter({ phone: '97000000', password: 'Mauvais1' }),
      ).rejects.toThrow(UnauthorizedException);

      const mise_a_jour = (
        membreRepoMock.update.mock.calls as [unknown, Partial<Membre>][]
      )[0][1];
      expect(mise_a_jour.tentativesConnexionEchouees).toBe(5);
      expect(mise_a_jour.connexionBloqueeJusqua).toBeInstanceOf(Date);
      expect(
        (mise_a_jour.connexionBloqueeJusqua as Date).getTime(),
      ).toBeGreaterThan(Date.now());
    });

    it('renvoie 429 quand le compte est bloqué, même avec le bon password', async () => {
      const blocage = new Date(Date.now() + 10 * 60 * 1000);
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        connexionBloqueeJusqua: blocage,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const err = await service
        .seConnecter({ phone: '97000000', password: 'Password1' })
        .catch((e: unknown) => e);

      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
      expect((err as HttpException).message).toContain('Réessayez dans');
    });

    it('débloque automatiquement après expiration du blocage', async () => {
      const blocageExpire = new Date(Date.now() - 1000);
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        connexionBloqueeJusqua: blocageExpire,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const result = await service.seConnecter({
        phone: '97000000',
        password: 'Password1',
      });

      expect(result.membre).toBe(membre);
      expect(membreRepoMock.update).toHaveBeenCalledWith(
        membre.id,
        expect.objectContaining({
          tentativesConnexionEchouees: 0,
          connexionBloqueeJusqua: null,
        }),
      );
    });
  });

  // ─── rafraichir ──────────────────────────────────────────────────────────

  describe('rafraichir', () => {
    it("émet un nouveau couple et révoque l'ancien (rotation)", async () => {
      const membre = await fabriqueMembre();
      const jetonActif = Object.assign(new JetonRafraichissement(), {
        membre,
        expireLe: new Date(Date.now() + 1_000_000),
        revoqueLe: null,
      });
      (jetonServiceMock.trouverActif as jest.Mock).mockResolvedValue(
        jetonActif,
      );

      const result = await service.rafraichir('refresh-token-brut');

      expect(jetonServiceMock.revoquer).toHaveBeenCalledWith(
        'refresh-token-brut',
      );
      expect(jetonServiceMock.creer).toHaveBeenCalledTimes(1);
      expect(result.accessToken).toBe('access.token.mock');
    });

    it("refuse le jeton d'un membre quand le rôle admin est exigé", async () => {
      const jeton = Object.assign(new JetonRafraichissement(), {
        membre: await fabriqueMembre(),
        expireLe: new Date(Date.now() + 1_000_000),
        revoqueLe: null,
      });
      (jetonServiceMock.trouverActif as jest.Mock).mockResolvedValue(jeton);

      await expect(
        service.rafraichir('jeton-membre', { roleExige: Role.ADMIN }),
      ).rejects.toThrow(UnauthorizedException);
      expect(jetonServiceMock.creer).not.toHaveBeenCalled();
    });

    it('révoque toute la famille si un jeton révoqué est présenté (détection de vol)', async () => {
      (jetonServiceMock.trouverActif as jest.Mock).mockResolvedValue(null);
      const membre = await fabriqueMembre();
      jetonRepoMock.findOne.mockResolvedValue({
        membre,
        hashJeton: 'refresh-token-brut_hash',
        revoqueLe: new Date(),
      });

      await expect(service.rafraichir('refresh-token-brut')).rejects.toThrow(
        UnauthorizedException,
      );

      expect(jetonServiceMock.revoquerTousPourMembre).toHaveBeenCalledWith(
        membre.id,
      );
    });

    it('refuse si le jeton est expiré', async () => {
      const membre = await fabriqueMembre();
      const jetonExpire = Object.assign(new JetonRafraichissement(), {
        membre,
        expireLe: new Date(Date.now() - 1000),
        revoqueLe: null,
      });
      (jetonServiceMock.trouverActif as jest.Mock).mockResolvedValue(
        jetonExpire,
      );

      await expect(service.rafraichir('expired-token')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(jetonServiceMock.revoquer).toHaveBeenCalledWith('expired-token');
    });
  });

  // ─── definirCodeRetrait ──────────────────────────────────────────────────

  describe('verifierPassword', () => {
    it('accepte le bon mot de passe, sans rien modifier', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.verifierPassword(1, 'Password1'),
      ).resolves.toBeUndefined();
      expect(membreRepoMock.update).not.toHaveBeenCalled();
    });

    it('compte un mot de passe faux et répond 403', async () => {
      const membre = await fabriqueMembre({ tentativesConnexionEchouees: 1 });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(service.verifierPassword(1, 'Mauvais1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(membreRepoMock.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ tentativesConnexionEchouees: 2 }),
      );
    });
  });

  describe('definirCodeRetrait', () => {
    it('refuse un code de retrait identique au password (comparaison brut)', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.definirCodeRetrait(1, {
          password: 'Password1',
          codeRetrait: 'Password1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepte et enregistre un code différent du password', async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.definirCodeRetrait(1, {
          password: 'Password1',
          codeRetrait: '73914',
        }),
      ).resolves.toBeUndefined();

      expect(membreRepoMock.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ codeRetrait: expect.any(String) as unknown }),
      );
    });

    it('lève un blocage en cours : les essais ratés de l’ancien code ne comptent plus', async () => {
      const membre = await fabriqueMembre({ tentativesCodeRetraitEchouees: 3 });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await service.definirCodeRetrait(1, {
        password: 'Password1',
        codeRetrait: '73914',
      });

      expect(membreRepoMock.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          tentativesCodeRetraitEchouees: 0,
          codeRetraitBloqueJusqua: null,
        }),
      );
    });

    it('refuse un code trop simple (400)', async () => {
      await expect(
        service.definirCodeRetrait(1, {
          password: 'Password1',
          codeRetrait: '11111',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(membreRepoMock.update).not.toHaveBeenCalled();
    });

    it('compte un mot de passe faux et répond 403', async () => {
      const membre = await fabriqueMembre({ tentativesConnexionEchouees: 1 });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.definirCodeRetrait(1, {
          password: 'Mauvais1',
          codeRetrait: '73914',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(membreRepoMock.update).toHaveBeenCalledTimes(1);
      expect(membreRepoMock.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ tentativesConnexionEchouees: 2 }),
      );
    });

    it('refuse (429) quand les essais de mot de passe sont bloqués', async () => {
      const membre = await fabriqueMembre({
        connexionBloqueeJusqua: new Date(Date.now() + 60_000),
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const err = await service
        .definirCodeRetrait(1, { password: 'Password1', codeRetrait: '73914' })
        .catch((e: unknown) => e);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
      expect(membreRepoMock.update).not.toHaveBeenCalled();
    });
  });

  // ─── changerPassword ─────────────────────────────────────────────────────

  describe('changerPassword', () => {
    it('ferme les autres sessions et renvoie de nouveaux jetons', async () => {
      const membre = await fabriqueMembre();
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const jetons = await service.changerPassword(1, {
        ancienPassword: 'Password1',
        nouveauPassword: 'Nouveau22',
      });

      expect(jetons.accessToken).toBe('access.token.mock');
      expect(jetons.refreshToken).toBeTruthy();
      // Supprimés et non révoqués, sinon un autre appareil ferait croire à un vol.
      expect(jetonServiceMock.supprimerTousPourMembre).toHaveBeenCalledWith(1);
      expect(jetonServiceMock.revoquerTousPourMembre).not.toHaveBeenCalled();
    });

    it('répond 403 si l’ancien mot de passe est faux, sans fermer de session', async () => {
      const membre = await fabriqueMembre();
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(
        service.changerPassword(1, {
          ancienPassword: 'Mauvais1',
          nouveauPassword: 'Nouveau22',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(jetonServiceMock.supprimerTousPourMembre).not.toHaveBeenCalled();
    });
  });

  // ─── verifierCodeRetrait ─────────────────────────────────────────────────

  describe('verifierCodeRetrait', () => {
    it('jeton réel accepté par les retraits, avec un identifiant différent à chaque fois', () => {
      const jwt = new JwtService({ secret: 'secret-de-test' });
      jwtServiceMock.sign.mockImplementation(((
        contenu: object,
        options: object,
      ) => jwt.sign(contenu, options)) as never);
      const retraits = Object.create(
        RetraitService.prototype,
      ) as RetraitService;
      Object.assign(retraits, { jwtService: jwt });
      const emettre = () =>
        (
          service as unknown as { emettrJetonRetrait: (id: number) => string }
        ).emettrJetonRetrait(1);
      const premier = retraits.extraireEtVerifierJetonRetrait(emettre(), 1);
      const second = retraits.extraireEtVerifierJetonRetrait(emettre(), 1);
      expect(premier.jti).toBeTruthy();
      expect(second.jti).not.toBe(premier.jti);
    });

    it('renvoie un jeton de retrait si le code est correct', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        codeBrut: '1234',
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const jeton = await service.verifierCodeRetrait(1, '1234');

      expect(typeof jeton).toBe('string');
      expect(membreRepoMock.update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ tentativesCodeRetraitEchouees: 0 }),
      );
    });

    it('lève ForbiddenException si le code est incorrect', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        codeBrut: '1234',
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(service.verifierCodeRetrait(1, '9999')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("lève BadRequestException si aucun code de retrait n'est défini", async () => {
      const membre = await fabriqueMembre({ passwordBrut: 'Password1' }); // pas de codeBrut
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(service.verifierCodeRetrait(1, '1234')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('bloque après 3 échecs consécutifs', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        codeBrut: '1234',
        tentativesCodeRetraitEchouees: 2,
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      await expect(service.verifierCodeRetrait(1, '9999')).rejects.toThrow(
        ForbiddenException,
      );

      const mise_a_jour = (
        membreRepoMock.update.mock.calls as [unknown, Partial<Membre>][]
      )[0][1];
      expect(mise_a_jour.tentativesCodeRetraitEchouees).toBe(3);
      expect(mise_a_jour.codeRetraitBloqueJusqua).toBeInstanceOf(Date);
    });

    it('renvoie 429 quand le code de retrait est bloqué', async () => {
      const membre = await fabriqueMembre({
        passwordBrut: 'Password1',
        codeBrut: '1234',
        codeRetraitBloqueJusqua: new Date(Date.now() + 20 * 60 * 1000),
      });
      membreRepoMock.createQueryBuilder.mockReturnValue(qb(membre));

      const err = await service
        .verifierCodeRetrait(1, '9999')
        .catch((e: unknown) => e);

      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    });
  });
});
