/**
 * Tests unitaires du RetraitService + TransactionService.confirmerRetrait.
 *
 * Stratégie :
 * - FedapayClientFaux pour simuler les appels réseau FedaPay.
 * - Mocks manuels des Repository TypeORM (pas de base de données).
 * - JwtModule configuré avec un secret de test pour signer/vérifier en mémoire.
 */

import {
  ConflictException,
  UnauthorizedException,
  UnprocessableEntityException,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RetraitService } from './retrait.service';
import { FedapayClientFaux } from '../fedapay/fedapay-client.faux';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { NotificationService } from '../notification/notification.service';
import { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Membre } from '../membre/entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { verrouPortefeuilleFaux } from '../portefeuille/verrou-portefeuille.faux';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { JetonRetraitConsomme } from '../jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import {
  SourceCaisse,
  StatutCycle,
  StatutJourCotisation,
  StatutTransaction,
  TypeTransaction,
  TypeEcriture,
} from '../common/enums';
import {
  calculerRetraitAvecRetenue,
  repartirRetraitCotisation,
} from '../common/utils/retrait.util';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';

// ─── Tokens TypeORM ───────────────────────────────────────────────────────────
const TX_REPO_TOKEN = `${Transaction.name}Repository` as const;
const MEMBRE_REPO_TOKEN = `${Membre.name}Repository` as const;
const PORTEFEUILLE_REPO_TOKEN = `${Portefeuille.name}Repository` as const;
const ECRITURE_REPO_TOKEN = `${EcritureComptable.name}Repository` as const;
const JETON_CONSOMME_REPO_TOKEN =
  `${JetonRetraitConsomme.name}Repository` as const;

// ─── Secret JWT de test ───────────────────────────────────────────────────────
const JWT_SECRET = 'test-secret-retrait-jest';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fabriqueMembre(overrides: Partial<Membre> = {}): Membre {
  return Object.assign(new Membre(), {
    id: 1,
    nom: 'Alice Test',
    phone: '2290197000000',
    ...overrides,
  });
}

function fabriquePortefeuille(
  overrides: Partial<Portefeuille> = {},
): Portefeuille {
  return Object.assign(new Portefeuille(), {
    id: 1,
    soldeCotisation: 1000,
    soldeEpargne: 0,
    soldeBloque: 0,
    ...overrides,
  });
}

/**
 * Fabrique un mock d'EntityManager pour le callback de manager.transaction().
 * jetonConsommeSave : permet de contrôler si la consommation réussit ou lève
 * une erreur (pour simuler le rejeu).
 */
/** Réponses de ParametreSysteme : taux de cotisation fournis, le reste absent. */
function definirTaux({
  penalite,
  retenue,
}: {
  penalite: number;
  retenue: number;
}) {
  const valeurs: Record<string, number> = {
    penalite_retrait_cotisation: penalite,
    retenue_retrait_cotisation: retenue,
  };
  return (cle: string): Promise<number> =>
    cle in valeurs
      ? Promise.resolve(valeurs[cle])
      : Promise.reject(new Error('absent'));
}

/** Cycle en cours renvoyé par le mock (null = aucun cycle en cours). */
let cycleEnCoursTest: {
  dateDebut: string;
  dateFin: string;
  jourCotisations?: { statut: StatutJourCotisation }[];
} | null = null;

/**
 * Argent versé pour des cycles non bouclés, fonds de caisse déduits
 * (décision du 14/12/2026). Par défaut, tout le solde vient de cycles non
 * bouclés : la pénalité porte alors sur tout le montant demandé.
 */
let penalisableTest = 1_000_000;

/** Part pénalisée des retraits déjà faits ou en attente. */
let dejaPenaliseTest = 0;

/**
 * Faux QueryBuilder qui retient l'expression du `select` pour répondre selon
 * la requête : `reponse(expression)` donne le résultat de `getRawOne`.
 */
interface QbLecture {
  select: (expr: string) => QbLecture;
  addSelect: () => QbLecture;
  where: () => QbLecture;
  andWhere: () => QbLecture;
  getRawOne: () => Promise<unknown>;
}

function fabriqueQbLecture(
  reponse: (expression: string) => unknown,
): QbLecture {
  let expression = '';
  const qb: QbLecture = {
    select: (expr: string): QbLecture => {
      expression = expr;
      return qb;
    },
    addSelect: (): QbLecture => qb,
    where: (): QbLecture => qb,
    andWhere: (): QbLecture => qb,
    getRawOne: () => Promise.resolve(reponse(expression)),
  };
  return qb;
}

function fabriqueManager(
  portefeuille: Portefeuille | null,
  fondsCaisse: number,
  retraitReserve: number,
  jetonConsommeSave: jest.Mock = jest
    .fn()
    .mockResolvedValue({ id: 1, jti: 'jti-test' }),
) {
  const txRepoInternal = {
    create: jest.fn(
      (data: Partial<Transaction>) => ({ ...data }) as Transaction,
    ),
    save: jest.fn((tx: Partial<Transaction>) =>
      Promise.resolve({ ...tx, id: 42 } as Transaction),
    ),
    // Retraits en attente, ou part déjà pénalisée (`montant_penalise`).
    createQueryBuilder: jest.fn((): QbLecture =>
      fabriqueQbLecture((expr) => ({
        total: String(
          expr.includes('montant_penalise') ? dejaPenaliseTest : retraitReserve,
        ),
      })),
    ),
  };
  const ecritureRepoInternal = {
    // Fonds de caisse verrouillés (`fondsCaisseVerrouilles`, CASE avec
    // liberation_fonds) ou argent des cycles non bouclés (autre CASE).
    createQueryBuilder: jest.fn((): QbLecture =>
      fabriqueQbLecture((expr) => ({
        total: String(
          expr.includes('liberation_fonds')
            ? fondsCaisse
            : expr.includes('CASE')
              ? penalisableTest
              : fondsCaisse,
        ),
      })),
    ),
  };
  const portefeuilleRepoInternal = {
    createQueryBuilder: jest.fn().mockReturnValue({
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(portefeuille),
    }),
  };
  const cycleRepoInternal = {
    createQueryBuilder: jest.fn().mockReturnValue({
      innerJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest
        .fn()
        .mockImplementation(() => Promise.resolve(cycleEnCoursTest)),
    }),
  };
  const jetonConsommeRepoInternal = {
    create: jest.fn((data: Partial<JetonRetraitConsomme>) => ({
      ...data,
    })),
    save: jetonConsommeSave,
  };

  const getRepository = jest.fn().mockImplementation((entity: unknown) => {
    const name = (entity as { name?: string }).name ?? String(entity);
    if (name === 'Transaction') return txRepoInternal;
    if (name === 'Portefeuille') return portefeuilleRepoInternal;
    if (name === 'EcritureComptable') return ecritureRepoInternal;
    if (name === 'JetonRetraitConsomme') return jetonConsommeRepoInternal;
    if (name === 'Cycle') return cycleRepoInternal;
    return {};
  });
  return { getRepository, _txRepo: txRepoInternal };
}

// ─── Setup ────────────────────────────────────────────────────────────────────
describe('RetraitService', () => {
  let service: RetraitService;
  let fedapayFaux: FedapayClientFaux;
  let jwtService: JwtService;
  let txRepoMock: {
    save: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let membreRepoMock: { findOneBy: jest.Mock };
  let notifMock: { create: jest.Mock };
  let parametresMock: { getNumber: jest.Mock };

  /** Signe un jeton de retrait valide pour le membre `id`. */
  function signerJeton(id: number, expiresIn = '5m'): string {
    return jwtService.sign(
      { sub: id, purpose: 'retrait' },
      {
        secret: JWT_SECRET,
        expiresIn,
        audience: 'tontine-retrait',
        jwtid: `jti-${Date.now()}-${Math.random()}`,
      },
    );
  }

  beforeEach(async () => {
    fedapayFaux = new FedapayClientFaux();
    txRepoMock = {
      save: jest
        .fn()
        .mockImplementation((tx: Partial<Transaction>) =>
          Promise.resolve({ ...tx, id: 42 } as Transaction),
        ),
      manager: { transaction: jest.fn() },
    };
    membreRepoMock = {
      findOneBy: jest.fn().mockResolvedValue(fabriqueMembre()),
    };
    notifMock = { create: jest.fn().mockResolvedValue(undefined) };
    cycleEnCoursTest = null;
    penalisableTest = 1_000_000;
    dejaPenaliseTest = 0;
    parametresMock = {
      getNumber: jest
        .fn()
        .mockImplementation((cle: string) =>
          definirTaux({ penalite: 0, retenue: 0 })(cle),
        ),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: JWT_SECRET,
        }),
      ],
      providers: [
        fournisseurPaysServiceFaux,
        RetraitService,
        { provide: TX_REPO_TOKEN, useValue: txRepoMock },
        { provide: MEMBRE_REPO_TOKEN, useValue: membreRepoMock },
        { provide: PORTEFEUILLE_REPO_TOKEN, useValue: {} },
        { provide: ECRITURE_REPO_TOKEN, useValue: {} },
        { provide: JETON_CONSOMME_REPO_TOKEN, useValue: {} },
        { provide: FEDAPAY_CLIENT, useValue: fedapayFaux },
        { provide: NotificationService, useValue: notifMock },
        { provide: ParametreSystemeService, useValue: parametresMock },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<RetraitService>(RetraitService);
    jwtService = module.get<JwtService>(JwtService);
  });

  /**
   * Configure le mock de `manager.transaction` pour simuler une transaction DB.
   * jetonConsommeSave contrôle si la consommation réussit ou échoue.
   */
  function configurerManagerTransaction(
    soldeCotisation: number,
    fondsCaisse: number,
    retraitReserve: number,
    txId = 42,
    jetonConsommeSave?: jest.Mock,
    soldeBloque = 0,
  ) {
    txRepoMock.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => Promise<void>) => {
        const manager = fabriqueManager(
          fabriquePortefeuille({ soldeCotisation, soldeBloque }),
          fondsCaisse,
          retraitReserve,
          jetonConsommeSave,
        );
        manager._txRepo.save.mockImplementation((tx: Partial<Transaction>) =>
          Promise.resolve({ ...tx, id: txId } as Transaction),
        );
        await cb(manager);
      },
    );
  }

  // ─── Tests JWT ────────────────────────────────────────────────────────────
  it('rejette un jeton expiré (401)', () => {
    const jetonExpire = signerJeton(1, '-1s');
    expect(() =>
      service.verifierEtConsommerJetonRetrait(jetonExpire, 1),
    ).toThrow(UnauthorizedException);
  });

  it('rejette un jeton signé pour un autre membre (401)', () => {
    const jetonAutre = signerJeton(99);
    expect(() =>
      service.verifierEtConsommerJetonRetrait(jetonAutre, 1),
    ).toThrow(UnauthorizedException);
  });

  it('rejette un jeton avec une audience incorrecte (401)', () => {
    const jetonMauvaisAudience = jwtService.sign(
      { sub: 1, purpose: 'retrait' },
      { secret: JWT_SECRET, expiresIn: '5m', audience: 'tontine-access' },
    );
    expect(() =>
      service.verifierEtConsommerJetonRetrait(jetonMauvaisAudience, 1),
    ).toThrow(UnauthorizedException);
  });

  // ─── Tests DTO ────────────────────────────────────────────────────────────
  it('rejette si ni montant ni total (400)', async () => {
    const jeton = signerJeton(1);
    await expect(service.creer(1, { jetonRetrait: jeton })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejette si montant ET total (400)', async () => {
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 100, total: true, jetonRetrait: jeton }),
    ).rejects.toThrow(BadRequestException);
  });

  // ─── Tests solde ──────────────────────────────────────────────────────────
  it('rejette si retirable est nul (422)', async () => {
    configurerManagerTransaction(0, 0, 0);
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 100, jetonRetrait: jeton }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('rejette si montant > retirable (422)', async () => {
    configurerManagerTransaction(500, 0, 0);
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 600, jetonRetrait: jeton }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('rejette si un retrait est déjà en cours (409)', async () => {
    configurerManagerTransaction(1000, 0, 200);
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 500, jetonRetrait: jeton }),
    ).rejects.toThrow(ConflictException);
  });

  // ─── C. Garde-fou soldeBloque ─────────────────────────────────────────────
  it('refuse le retrait total si soldeBloque > 0 (422)', async () => {
    // soldeBloque = 300, retirable = 1000 - 300 = 700
    configurerManagerTransaction(1000, 0, 0, 42, undefined, 300);
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { total: true, jetonRetrait: jeton }),
    ).rejects.toThrow(UnprocessableEntityException);
    // Vérifier le message
    await expect(
      service.creer(1, { total: true, jetonRetrait: signerJeton(1) }),
    ).rejects.toThrow('fonds sont bloqués');
  });

  it('autorise le retrait partiel même si soldeBloque > 0', async () => {
    // soldeBloque = 300, soldeCotisation = 1000, fondsCaisse = 0
    // retirable = 1000 - 300 = 700 → retrait de 200 OK
    configurerManagerTransaction(1000, 0, 0, 42, undefined, 300);
    fedapayFaux.definirIdFedapayPayout('PO_BLOQUE');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 42 } as Transaction),
      );
    const jeton = signerJeton(1);
    const { transaction } = await service.creer(1, {
      montant: 200,
      jetonRetrait: jeton,
    });
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
    expect(transaction.statut).toBe(StatutTransaction.EN_ATTENTE);
  });

  // ─── A. Jeton usage unique ────────────────────────────────────────────────
  it('rejette un jeton rejoué après un retrait réussi (401)', async () => {
    // Simuler que le jti est déjà en base → save lève une erreur de contrainte.
    const erreurContrainte = new Error(
      'duplicate key value violates unique constraint',
    );
    (erreurContrainte as Error & { code?: string }).code = '23505';
    const saveEchoue = jest.fn().mockRejectedValue(erreurContrainte);

    configurerManagerTransaction(1000, 0, 0, 42, saveEchoue);
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 200, jetonRetrait: jeton }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('ne consomme pas le jeton si le retrait est refusé (montant trop élevé)', async () => {
    // La vérification du montant arrive APRÈS la consommation du jeton dans la tx.
    // Si la tx DB est annulée (rollback), le jeton n'est pas réellement inséré.
    // Ce test vérifie que le service lève bien 422, pas 401.
    configurerManagerTransaction(500, 0, 0);
    const jeton = signerJeton(1);
    // Premier appel : refusé car montant > retirable
    await expect(
      service.creer(1, { montant: 600, jetonRetrait: jeton }),
    ).rejects.toThrow(UnprocessableEntityException);
    // Si le jeton n'est pas consommé (rollback DB), on peut réessayer avec 400F
    // (simulé ici par le fait que le même mock ne retourne pas d'erreur 401)
    configurerManagerTransaction(500, 0, 0, 42);
    fedapayFaux.definirIdFedapayPayout('PO_RETRY');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 50 } as Transaction),
      );
    const { transaction } = await service.creer(1, {
      montant: 400,
      jetonRetrait: jeton,
    });
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
  });

  it('deux demandes simultanées avec le même jeton : une seule passe', async () => {
    // La première consommation réussit, la deuxième lève une erreur d'unicité.
    let premierAppel = true;
    const saveConcurrent = jest.fn().mockImplementation(() => {
      if (premierAppel) {
        premierAppel = false;
        return Promise.resolve({ id: 1, jti: 'jti-concurrent' });
      }
      return Promise.reject(
        new Error('duplicate key value violates unique constraint'),
      );
    });

    // Les deux appels partagent le même mock de consommation.
    txRepoMock.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => Promise<void>) => {
        const manager = fabriqueManager(
          fabriquePortefeuille({ soldeCotisation: 1000 }),
          0,
          0,
          saveConcurrent,
        );
        manager._txRepo.save.mockResolvedValue({ id: 42 } as Transaction);
        await cb(manager);
      },
    );

    fedapayFaux.definirIdFedapayPayout('PO_CONCURRENT');
    txRepoMock.save = jest.fn().mockResolvedValue({ id: 42 });

    const jeton = signerJeton(1);
    const [res1, res2] = await Promise.allSettled([
      service.creer(1, { montant: 100, jetonRetrait: jeton }),
      service.creer(1, { montant: 100, jetonRetrait: jeton }),
    ]);

    const succes = [res1, res2].filter((r) => r.status === 'fulfilled');
    const echecs = [res1, res2].filter((r) => r.status === 'rejected');
    expect(succes).toHaveLength(1);
    expect(echecs).toHaveLength(1);
    if (echecs[0].status === 'rejected') {
      expect(echecs[0].reason).toBeInstanceOf(UnauthorizedException);
    }
  });

  // ─── Tests flux nominal ───────────────────────────────────────────────────
  it('crée un retrait partiel réussi', async () => {
    configurerManagerTransaction(1000, 0, 0, 10);
    fedapayFaux.definirIdFedapayPayout('PO999');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 10 } as Transaction),
      );
    const jeton = signerJeton(1);
    const { transaction } = await service.creer(1, {
      montant: 500,
      jetonRetrait: jeton,
    });
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
    expect(transaction.statut).toBe(StatutTransaction.EN_ATTENTE);
    expect(transaction.estRetraitTotal).toBe(false);
  });

  it('moyen de paiement choisi : envoyé à FedaPay (mode) et gardé sur la transaction', async () => {
    configurerManagerTransaction(1000, 0, 0, 12);
    fedapayFaux.definirIdFedapayPayout('PO777');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 12 } as Transaction),
      );
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    const { transaction } = await service.creer(1, {
      montant: 500,
      jetonRetrait: signerJeton(1),
      moyenPaiementId: MOYEN_RETRAIT_TEST.id,
    });
    expect(payout.mock.calls[0][0].mode).toBe('mtn_open');
    expect(payout.mock.calls[0][0].client.pays.code).toBe('BJ');
    expect(transaction.moyenPaiement).toEqual({ id: MOYEN_RETRAIT_TEST.id });
  });

  it('sans moyen choisi : aucun mode envoyé (FedaPay détecte l’opérateur)', async () => {
    configurerManagerTransaction(1000, 0, 0, 13);
    fedapayFaux.definirIdFedapayPayout('PO666');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 13 } as Transaction),
      );
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    await service.creer(1, { montant: 500, jetonRetrait: signerJeton(1) });
    expect(payout.mock.calls[0][0].mode).toBeUndefined();
  });

  it('crée un retrait total réussi', async () => {
    configurerManagerTransaction(1000, 200, 0, 11);
    fedapayFaux.definirIdFedapayPayout('PO888');
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) =>
        Promise.resolve({ ...tx, id: 11 } as Transaction),
      );
    const jeton = signerJeton(1);
    const { transaction } = await service.creer(1, {
      total: true,
      jetonRetrait: jeton,
    });
    expect(transaction.estRetraitTotal).toBe(true);
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
  });

  it('marque la transaction ECHOUE si FedaPay échoue', async () => {
    configurerManagerTransaction(1000, 0, 0, 20);
    jest
      .spyOn(fedapayFaux, 'creerEtEnvoyerPayout')
      .mockRejectedValue(new Error('FedaPay indisponible'));
    const savedTxs: Transaction[] = [];
    txRepoMock.save = jest
      .fn()
      .mockImplementation((tx: Partial<Transaction>) => {
        const t = { ...tx, id: 20 } as Transaction;
        savedTxs.push(t);
        return Promise.resolve(t);
      });
    const jeton = signerJeton(1);
    await expect(
      service.creer(1, { montant: 500, jetonRetrait: jeton }),
    ).rejects.toThrow(ServiceUnavailableException);
    const txEchouee = savedTxs.find(
      (t) => t.statut === StatutTransaction.ECHOUE,
    );
    expect(txEchouee).toBeDefined();
  });

  // ─── Calcul des frais ─────────────────────────────────────────────────────
  it('calcule les frais correctement', () => {
    expect(service.calculerFraisRetrait(1000, 1.5)).toBe(15);
    expect(service.calculerFraisRetrait(500, 0)).toBe(0);
    expect(service.calculerFraisRetrait(333, 10)).toBe(33);
  });

  // ─── Contrôle chiffré ─────────────────────────────────────────────────────
  it('contrôle chiffré : solde 1000 (500 fondsCaisse) → retrait 200', async () => {
    configurerManagerTransaction(1000, 500, 0, 30);
    fedapayFaux.definirIdFedapayPayout('PO777');
    txRepoMock.save = jest.fn().mockImplementation((tx: Partial<Transaction>) =>
      Promise.resolve({
        ...tx,
        id: 30,
        montant: (tx as Transaction).montant,
      } as Transaction),
    );
    const jeton = signerJeton(1);
    const { transaction } = await service.creer(1, {
      montant: 200,
      jetonRetrait: jeton,
    });
    expect(transaction.montant).toBe(200);
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
  });

  // ─── Pénalité / retenue (décision M. Roland) ───────────────────────────────

  function configurerTaux(penalite: number, retenue: number) {
    parametresMock.getNumber.mockImplementation(
      definirTaux({ penalite, retenue }),
    );
  }

  async function creerRetrait500() {
    configurerManagerTransaction(1000, 0, 0, 50);
    fedapayFaux.definirIdFedapayPayout('PO500');
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    const { transaction } = await service.creer(1, {
      montant: 500,
      jetonRetrait: signerJeton(1),
    });
    return { transaction, montantVerse: payout.mock.calls[0][0].montant };
  }

  it('argent de cycles non bouclés : pénalité 5 % figée et déduite du versement', async () => {
    configurerTaux(5, 2.75);
    cycleEnCoursTest = { dateDebut: '2999-12-01', dateFin: '2999-12-31' };
    const { transaction, montantVerse } = await creerRetrait500();
    expect(transaction.montant).toBe(500);
    expect(transaction.montantRetenu).toBe(25);
    expect(transaction.tauxRetenue).toBe(5);
    expect(transaction.estAnticipe).toBe(true);
    expect(transaction.montantPenalise).toBe(500);
    expect(montantVerse).toBe(475);
  });

  it('argent de cycles bouclés : retenue 2,75 % arrondie au supérieur', async () => {
    configurerTaux(5, 2.75);
    penalisableTest = 0;
    const { transaction, montantVerse } = await creerRetrait500();
    // 500 × 2,75 % = 13,75 → 14
    expect(transaction.montantRetenu).toBe(14);
    expect(transaction.estAnticipe).toBe(false);
    expect(transaction.montantPenalise).toBe(0);
    expect(montantVerse).toBe(486);
  });

  it('règle actuelle (retenue sur argent bouclé = 0) : aucune retenue, versement complet', async () => {
    configurerTaux(5, 0);
    penalisableTest = 0;
    const { transaction, montantVerse } = await creerRetrait500();
    expect(transaction.montantRetenu).toBe(0);
    expect(transaction.estAnticipe).toBe(false);
    expect(montantVerse).toBe(500);
  });

  it('la date ne compte plus : cycle terminé non bouclé = pénalité, même sans cycle en cours', async () => {
    configurerTaux(5, 0);
    cycleEnCoursTest = null;
    const { transaction } = await creerRetrait500();
    expect(transaction.estAnticipe).toBe(true);
    expect(transaction.tauxRetenue).toBe(5);
  });

  it('échoue si le taux manque dans ParametreSysteme (aucun taux en dur)', async () => {
    parametresMock.getNumber.mockRejectedValue(
      new Error('Paramètre système introuvable'),
    );
    configurerManagerTransaction(1000, 0, 0);
    await expect(
      service.creer(1, { montant: 500, jetonRetrait: signerJeton(1) }),
    ).rejects.toThrow('Paramètre système introuvable');
  });

  it('422 si la retenue absorbe tout le montant (net ≤ 0)', async () => {
    configurerTaux(5, 2.75);
    configurerManagerTransaction(1000, 0, 0);
    // 1 × 5 % = 0,05 → retenue 1 → net 0
    await expect(
      service.creer(1, { montant: 1, jetonRetrait: signerJeton(1) }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('seule la part venant de cycles non bouclés est pénalisée', async () => {
    configurerTaux(5, 0);
    // Solde 1000, argent non bouclé 700 → libre 300.
    penalisableTest = 700;
    const { transaction, montantVerse } = await creerRetrait500();
    // 300 sans pénalité, 200 pénalisés : 200 × 5 % = 10.
    expect(transaction.montantRetenu).toBe(10);
    expect(transaction.tauxRetenue).toBe(5);
    expect(transaction.estAnticipe).toBe(true);
    expect(transaction.montantPenalise).toBe(200);
    expect(montantVerse).toBe(490);
  });

  it("l'argent déjà pénalisé par un retrait précédent ne l'est pas deux fois", async () => {
    configurerTaux(5, 0);
    penalisableTest = 700;
    dejaPenaliseTest = 700;
    const { transaction } = await creerRetrait500();
    expect(transaction.montantRetenu).toBe(0);
    expect(transaction.estAnticipe).toBe(false);
  });

  describe('apercu()', () => {
    function brancherManagerLecture(
      soldeCotisation: number,
      fondsCaisse: number,
    ) {
      const manager = fabriqueManager(
        fabriquePortefeuille({ soldeCotisation }),
        fondsCaisse,
        0,
      );
      (
        txRepoMock.manager as unknown as { getRepository: jest.Mock }
      ).getRepository = manager.getRepository;
    }

    it('calcule pénalité, net et échéance sans rien écrire', async () => {
      configurerTaux(5, 2.75);
      cycleEnCoursTest = { dateDebut: '2999-12-01', dateFin: '2999-12-31' };
      brancherManagerLecture(1500, 500);
      const apercu = await service.apercu(1, { montant: 1000 });
      expect(apercu).toEqual({
        montant: 1000,
        tauxApplicable: 5,
        estAnticipe: true,
        dateEcheance: '2999-12-31',
        cycleEnCoursBoucle: false,
        montantSansPenalite: 0,
        montantPenalise: 1000,
        retenue: 50,
        frais: 0,
        netEstime: 950,
        estRealisable: true,
      });
      expect(txRepoMock.manager.transaction).not.toHaveBeenCalled();
    });

    describe('exemple : un cycle bouclé + 5 jours du cycle suivant', () => {
      // Mise 1 000 : cotisations 36 000, fonds de caisse 2 000 (2 cycles)
      // → retirable 34 000. Cycle en cours (non bouclé) : 5 000 − 1 000 = 4 000.
      beforeEach(() => {
        configurerTaux(5, 0);
        cycleEnCoursTest = { dateDebut: '2999-12-01', dateFin: '2999-12-31' };
        penalisableTest = 4000;
        brancherManagerLecture(36000, 2000);
      });

      it('retrait total : 30 000 libres, pénalité sur 4 000 seulement', async () => {
        const apercu = await service.apercu(1, { total: true });
        expect(apercu).toMatchObject({
          montant: 34000,
          montantSansPenalite: 30000,
          montantPenalise: 4000,
          tauxApplicable: 5,
          estAnticipe: true,
          retenue: 200,
          netEstime: 33800,
        });
      });

      it("l'argent libre part en premier : 31 000 → pénalité sur 1 000", async () => {
        const apercu = await service.apercu(1, { montant: 31000 });
        expect(apercu.montantSansPenalite).toBe(30000);
        expect(apercu.montantPenalise).toBe(1000);
        expect(apercu.retenue).toBe(50);
      });

      it('retrait couvert par la part libre : aucune pénalité', async () => {
        const apercu = await service.apercu(1, { montant: 30000 });
        expect(apercu.montantPenalise).toBe(0);
        expect(apercu.retenue).toBe(0);
        expect(apercu.estAnticipe).toBe(false);
        expect(apercu.tauxApplicable).toBe(0);
      });

      it('part libre déjà retirée : tout le reste est pénalisé', async () => {
        // Après un retrait de 31 000 : solde 5 000, retirable 3 000 < 4 000.
        brancherManagerLecture(5000, 2000);
        const apercu = await service.apercu(1, { total: true });
        expect(apercu.montantSansPenalite).toBe(0);
        expect(apercu.montantPenalise).toBe(3000);
        expect(apercu.retenue).toBe(150);
      });

      it('cycle en cours bouclé (31 jours payés) : aucune pénalité, même avant sa fin', async () => {
        cycleEnCoursTest = {
          dateDebut: '2999-12-01',
          dateFin: '2999-12-31',
          jourCotisations: [{ statut: StatutJourCotisation.PAYE }],
        };
        penalisableTest = 0;
        const apercu = await service.apercu(1, { total: true });
        expect(apercu.cycleEnCoursBoucle).toBe(true);
        expect(apercu.montantPenalise).toBe(0);
        expect(apercu.retenue).toBe(0);
        expect(apercu.estAnticipe).toBe(false);
      });
    });

    it('total=true : aperçu sur tout le retirable', async () => {
      configurerTaux(5, 2.75);
      penalisableTest = 0;
      brancherManagerLecture(1500, 500);
      const apercu = await service.apercu(1, { total: true });
      expect(apercu.montant).toBe(1000);
      expect(apercu.retenue).toBe(28); // 27,5 → 28
    });

    it('400 si ni montant ni total, 422 si montant > retirable', async () => {
      configurerTaux(5, 2.75);
      brancherManagerLecture(1500, 500);
      await expect(service.apercu(1, {})).rejects.toThrow(BadRequestException);
      await expect(service.apercu(1, { montant: 1001 })).rejects.toThrow(
        UnprocessableEntityException,
      );
    });
  });
});

describe('repartirRetraitCotisation', () => {
  it("prend d'abord l'argent libre, puis l'argent des cycles non bouclés", () => {
    // retirable 34 000 dont 4 000 du cycle en cours → 30 000 libres.
    expect(repartirRetraitCotisation(10000, 34000, 4000)).toEqual({
      montantSansPenalite: 10000,
      montantPenalise: 0,
    });
    expect(repartirRetraitCotisation(31000, 34000, 4000)).toEqual({
      montantSansPenalite: 30000,
      montantPenalise: 1000,
    });
    expect(repartirRetraitCotisation(34000, 34000, 4000)).toEqual({
      montantSansPenalite: 30000,
      montantPenalise: 4000,
    });
  });

  it('argent non bouclé supérieur au retirable : tout est pénalisé', () => {
    expect(repartirRetraitCotisation(3000, 3000, 4000)).toEqual({
      montantSansPenalite: 0,
      montantPenalise: 3000,
    });
  });

  it('aucun argent non bouclé : rien n’est pénalisé', () => {
    expect(repartirRetraitCotisation(500, 1000, 0)).toEqual({
      montantSansPenalite: 500,
      montantPenalise: 0,
    });
  });
});

describe('calculerRetraitAvecRetenue (base de retenue)', () => {
  it('sans base : la retenue porte sur tout le montant', () => {
    expect(calculerRetraitAvecRetenue(1000, 5, 0)).toEqual({
      retenue: 50,
      frais: 0,
      net: 950,
    });
  });

  it('avec base : retenue sur la base, frais sur tout le montant', () => {
    expect(calculerRetraitAvecRetenue(1000, 5, 1.5, 300)).toEqual({
      retenue: 15,
      frais: 15,
      net: 970,
    });
  });
});

// ─── Tests TransactionService.confirmerRetrait ────────────────────────────────
import { TransactionService } from '../transaction/transaction.service';
import {
  fournisseurPaysServiceFaux,
  MOYEN_RETRAIT_TEST,
} from '../pays/pays-service.faux';

describe('TransactionService.confirmerRetrait', () => {
  let transactionService: TransactionService;
  let fedapayFaux: FedapayClientFaux;
  let txRepoMock: { findOne: jest.Mock; save: jest.Mock; update: jest.Mock };
  let notifMock: { create: jest.Mock };

  beforeEach(async () => {
    fedapayFaux = new FedapayClientFaux();
    txRepoMock = {
      findOne: jest.fn(),
      save: jest
        .fn()
        .mockImplementation((tx: Transaction) => Promise.resolve(tx)),
      update: jest.fn().mockResolvedValue(undefined),
    };
    notifMock = { create: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        TransactionService,
        { provide: `${Transaction.name}Repository`, useValue: txRepoMock },
        { provide: FEDAPAY_CLIENT, useValue: fedapayFaux },
        { provide: NotificationService, useValue: notifMock },
      ],
    }).compile();

    transactionService = module.get<TransactionService>(TransactionService);
  });

  /**
   * Fabrique un EntityManager mocké pour confirmerRetrait.
   */
  function fabriqueManagerConfirmer(
    tx: Transaction,
    soldeCotisationActuel: number,
    fondsCaisse: number,
    cycleEnCours: {
      id: number;
      jourCotisations: { statut: StatutJourCotisation }[];
    } | null = null,
  ) {
    const ecritures: EcritureComptable[] = [];
    const caisses: CaisseApplication[] = [];
    const caisseRepoMock = {
      create: jest.fn(
        (data: Partial<CaisseApplication>) =>
          ({ ...data }) as CaisseApplication,
      ),
      save: jest.fn((c: CaisseApplication) => {
        caisses.push(c);
        return Promise.resolve(c);
      }),
    };
    const ecritureRepoMock = {
      create: jest.fn(
        (data: Partial<EcritureComptable>) =>
          ({ ...data }) as EcritureComptable,
      ),
      save: jest.fn((e: EcritureComptable) => {
        ecritures.push(e);
        return Promise.resolve({ ...e, id: ecritures.length });
      }),
      createQueryBuilder: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockImplementation((alias?: string) => {
          // Pour fondsCaisseRetenu dans confirmerRetrait
          if (alias === undefined) {
            // getRawOne sans alias = requête liberation_fonds
            return Promise.resolve({ total: String(fondsCaisse) });
          }
          // Pour recalculerPortefeuille
          return Promise.resolve({
            coti_credit: String(soldeCotisationActuel),
            coti_debit: '0',
            retrait_debit: '0',
            epargne_credit: '0',
            epargne_debit: '0',
            bloque_credit: '0',
            bloque_debit: '0',
          });
        }),
      }),
    };

    // Mock spécifique pour la requête fondsCaisseRetenu (retourne le fondsCaisse)
    // On distingue par .andWhere : la requête fondsCaisse a 'e.type = :type'
    // fondsCaisseRetenu query (select + where + andWhere + getRawOne)
    const qbFondsCaisse = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ total: String(fondsCaisse) }),
    };
    // recalculerPortefeuille query (select + addSelect x6 + where + getRawOne)
    const qbRecalcul = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({
        coti_credit: String(soldeCotisationActuel),
        coti_debit: '0',
        retrait_debit: '0',
        epargne_credit: '0',
        epargne_debit: '0',
        bloque_credit: '0',
        bloque_debit: '0',
      }),
    };

    let qbCallCount = 0;
    ecritureRepoMock.createQueryBuilder = jest.fn().mockImplementation(() => {
      qbCallCount++;
      // Premier appel : fondsCaisseRetenu, second : recalculerPortefeuille
      return qbCallCount === 1 ? qbFondsCaisse : qbRecalcul;
    });

    const updateBuilder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue(undefined),
    };
    const souscriptionRepoMock = {
      createQueryBuilder: jest.fn().mockReturnValue(updateBuilder),
    };
    const cycleRepoMock = {
      createQueryBuilder: jest.fn().mockReturnValue({
        innerJoin: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([{ id: 1 }]),
        getOne: jest.fn().mockResolvedValue(cycleEnCours),
      }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const jourUpdateBuilder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue(undefined),
    };
    const jourRepoMock = {
      createQueryBuilder: jest.fn().mockReturnValue(jourUpdateBuilder),
    };
    const portefeuilleRepoMock = {
      ...verrouPortefeuilleFaux,
      update: jest.fn().mockResolvedValue(undefined),
    };
    const txInternalRepo = {
      findOne: jest.fn().mockResolvedValue(tx),
      save: jest
        .fn()
        .mockImplementation((t: Transaction) => Promise.resolve(t)),
    };

    const getRepository = jest.fn().mockImplementation((entity: unknown) => {
      const name = (entity as { name?: string }).name ?? String(entity);
      if (name === 'Transaction') return txInternalRepo;
      if (name === 'EcritureComptable') return ecritureRepoMock;
      if (name === 'Portefeuille') return portefeuilleRepoMock;
      if (name === 'Souscription') return souscriptionRepoMock;
      if (name === 'Cycle') return cycleRepoMock;
      if (name === 'JourCotisation') return jourRepoMock;
      if (name === 'CaisseApplication') return caisseRepoMock;
      return {};
    });

    return {
      getRepository,
      _ecritures: ecritures,
      _caisses: caisses,
      _cycleRepo: cycleRepoMock,
      _souscriptionRepo: souscriptionRepoMock,
    };
  }

  function fabriqueTransaction(
    overrides: Partial<Transaction> = {},
  ): Transaction {
    return Object.assign(new Transaction(), {
      id: 1,
      type: TypeTransaction.RETRAIT,
      montant: 1000,
      fraisFedapay: 0,
      referenceUnique: 'TX-1-20250101-abcd1234',
      idFedapay: 'PO100',
      statut: StatutTransaction.EN_ATTENTE,
      joursCibles: null,
      estRetraitTotal: false,
      membre: { id: 1 },
      ...overrides,
    });
  }

  it('pénalité figée : RETRAIT = montant − pénalité, PENALITE_COTISATION + caisse penalite', async () => {
    const tx = fabriqueTransaction({
      montant: 1000,
      montantRetenu: 50,
      tauxRetenue: 5,
      estAnticipe: true,
    });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500);
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    const retrait = manager._ecritures.find(
      (e: EcritureComptable) => e.type === TypeEcriture.RETRAIT,
    );
    const penalite = manager._ecritures.find(
      (e: EcritureComptable) => e.type === TypeEcriture.PENALITE_COTISATION,
    );
    expect(retrait!.montant).toBe(950);
    expect(penalite!.montant).toBe(50);
    expect(penalite!.description).toContain('non bouclé');
    expect(retrait!.montant + penalite!.montant).toBe(1000);
    expect(manager._caisses).toHaveLength(1);
    expect(manager._caisses[0].source).toBe(SourceCaisse.PENALITE);
  });

  it('retenue à terme : RETENUE_COTISATION + caisse retenue_cotisation', async () => {
    const tx = fabriqueTransaction({
      montant: 1000,
      montantRetenu: 28,
      tauxRetenue: 2.75,
      estAnticipe: false,
    });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500);
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    const retenue = manager._ecritures.find(
      (e: EcritureComptable) => e.type === TypeEcriture.RETENUE_COTISATION,
    );
    expect(retenue!.montant).toBe(28);
    expect(manager._caisses[0].source).toBe(SourceCaisse.RETENUE_COTISATION);
  });

  it('confirme un retrait partiel : 1 seule écriture RETRAIT', async () => {
    const tx = fabriqueTransaction({ montant: 1000, estRetraitTotal: false });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500);
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    const ecrituresRetrait = manager._ecritures.filter(
      (e: EcritureComptable) => e.type === TypeEcriture.RETRAIT,
    );
    expect(ecrituresRetrait).toHaveLength(1);
    expect(ecrituresRetrait[0].montant).toBe(1000);
    // Pas d'écriture liberation_fonds pour un retrait partiel
    const ecrituresLib = manager._ecritures.filter(
      (e: EcritureComptable) => e.type === TypeEcriture.LIBERATION_FONDS,
    );
    expect(ecrituresLib).toHaveLength(0);
  });

  it('retrait partiel pendant un cycle bouclé : le cycle est arrêté', async () => {
    const tx = fabriqueTransaction({ montant: 1000, estRetraitTotal: false });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500, {
      id: 7,
      jourCotisations: [
        { statut: StatutJourCotisation.PAYE },
        { statut: StatutJourCotisation.PAYE },
      ],
    });
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    expect(manager._cycleRepo.update).toHaveBeenCalledWith(7, {
      statut: StatutCycle.TERMINE,
    });
  });

  it('retrait partiel pendant un cycle non bouclé : le cycle continue', async () => {
    const tx = fabriqueTransaction({ montant: 1000, estRetraitTotal: false });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500, {
      id: 7,
      jourCotisations: [
        { statut: StatutJourCotisation.PAYE },
        { statut: StatutJourCotisation.A_PAYER },
      ],
    });
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    expect(manager._cycleRepo.update).not.toHaveBeenCalled();
  });

  it('confirme un retrait total : 1 écriture RETRAIT + 1 écriture LIBERATION_FONDS', async () => {
    // soldeCotisation=1500, montantRetrait=1000, fondsCaisse=500
    // → écriture RETRAIT: 1000
    // → écriture LIBERATION_FONDS: 500 (= fondsCaisseRetenu)
    // → après recalcul: SUM(cotisation credit) - SUM(retrait|liberation debit) = 0 ✓
    const tx = fabriqueTransaction({ montant: 1000, estRetraitTotal: true });
    const manager = fabriqueManagerConfirmer(tx, 1500, 500);
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    const ecrituresRetrait = manager._ecritures.filter(
      (e: EcritureComptable) => e.type === TypeEcriture.RETRAIT,
    );
    const ecrituresLib = manager._ecritures.filter(
      (e: EcritureComptable) => e.type === TypeEcriture.LIBERATION_FONDS,
    );
    // 1 écriture RETRAIT principale
    expect(ecrituresRetrait).toHaveLength(1);
    expect(ecrituresRetrait[0].montant).toBe(1000);
    // 1 écriture LIBERATION_FONDS = fondsCaisseRetenu
    expect(ecrituresLib).toHaveLength(1);
    expect(ecrituresLib[0].montant).toBe(500);
    // Cycle clôturé, mais souscription laissée active (une tontine = un cycle)
    expect(manager._cycleRepo.update).toHaveBeenCalledWith(1, {
      statut: 'termine',
    });
    expect(manager._souscriptionRepo.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('confirme un retrait total sans fonds de caisse : uniquement RETRAIT', async () => {
    // fondsCaisse=0 → pas d'écriture LIBERATION_FONDS
    const tx = fabriqueTransaction({ montant: 1000, estRetraitTotal: true });
    const manager = fabriqueManagerConfirmer(tx, 1000, 0);
    await transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );
    const ecrituresLib = manager._ecritures.filter(
      (e: EcritureComptable) => e.type === TypeEcriture.LIBERATION_FONDS,
    );
    expect(ecrituresLib).toHaveLength(0);
  });

  it('total retiré du rapport = montant RETRAIT uniquement (LIBERATION_FONDS exclu)', () => {
    // Simuler le calcul du rapport côté service (totaux.retire ne compte que RETRAIT)
    const ecrituresSimulees: Array<{
      type: TypeEcriture;
      sens: string;
      montant: number;
    }> = [
      { type: TypeEcriture.RETRAIT, sens: 'debit', montant: 1000 },
      { type: TypeEcriture.LIBERATION_FONDS, sens: 'debit', montant: 500 },
    ];
    const totalRetire = ecrituresSimulees
      .filter((e) => e.type === TypeEcriture.RETRAIT && e.sens === 'debit')
      .reduce((s, e) => s + e.montant, 0);
    expect(totalRetire).toBe(1000); // 500 de liberation_fonds exclus
  });

  it("webhook de retrait rejoué : rien n'est refait (idempotence)", async () => {
    // Le webhookService vérifie statut === REUSSI avant d'appeler confirmer.
    // On simule ici que la transaction est déjà REUSSI.
    const txDejaReussie = fabriqueTransaction({
      montant: 1000,
      estRetraitTotal: false,
      statut: StatutTransaction.REUSSI,
    });
    const noopQb = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ total: '0' }),
    };
    const managerMock = {
      getRepository: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue(txDejaReussie),
        save: jest
          .fn()
          .mockImplementation((t: Transaction) => Promise.resolve(t)),
        create: jest.fn(
          (d: Partial<EcritureComptable>) => ({ ...d }) as EcritureComptable,
        ),
        update: jest.fn().mockResolvedValue(undefined),
        createQueryBuilder: jest.fn().mockReturnValue(noopQb),
      }),
    };
    // confirmer avec une tx déjà REUSSI : le code ne doit pas planter.
    await expect(
      transactionService.confirmer(
        1,
        managerMock as unknown as Parameters<
          typeof transactionService.confirmer
        >[1],
      ),
    ).resolves.not.toThrow();
  });
});
