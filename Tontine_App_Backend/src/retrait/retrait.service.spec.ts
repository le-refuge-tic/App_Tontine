import { fournisseurPlafondKycFaux } from '../kyc/plafond-retrait-kyc.faux';
/**
 * Tests unitaires du RetraitService + TransactionService.confirmerRetrait.
 *
 * Règles (décisions du 17-18/12/2026) : le membre choisit un cycle ; partiel
 * seulement sur un cycle fini (terminé ou bouclé) ; « Tout retirer » vide le
 * cycle choisi ; pénalité (`penalite_retrait_cotisation`, 0 aujourd'hui)
 * seulement si le cycle en cours est vidé avant d'être bouclé.
 *
 * Stratégie :
 * - FedapayClientFaux pour simuler les appels réseau FedaPay.
 * - Mocks manuels des Repository TypeORM (pas de base de données). L'argent
 *   de chaque cycle (`etatsCyclesRetrait`, requête SQL) est simulé par
 *   `cyclesTest` ; le vrai calcul est vérifié sur PostgreSQL dans
 *   `test/depots.integrite-spec.ts`.
 * - JwtModule configuré avec un secret de test pour signer/vérifier en mémoire.
 */

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RetraitService } from './retrait.service';
import { FedapayClientFaux } from '../fedapay/fedapay-client.faux';
import { FEDAPAY_CLIENT } from '../fedapay/fedapay-client.interface';
import { RetraitRefuseError } from '../fedapay/paiement-direct';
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
  TypeEcriture,
  TypeTransaction,
} from '../common/enums';
import { calculerRetraitAvecRetenue } from '../common/utils/retrait.util';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import { TransactionService } from '../transaction/transaction.service';
import {
  fournisseurPaysServiceFaux,
  MOYEN_RETRAIT_TEST,
} from '../pays/pays-service.faux';

// ─── Tokens TypeORM ───────────────────────────────────────────────────────────
const TX_REPO_TOKEN = `${Transaction.name}Repository` as const;
const MEMBRE_REPO_TOKEN = `${Membre.name}Repository` as const;
const PORTEFEUILLE_REPO_TOKEN = `${Portefeuille.name}Repository` as const;
const ECRITURE_REPO_TOKEN = `${EcritureComptable.name}Repository` as const;
const JETON_CONSOMME_REPO_TOKEN =
  `${JetonRetraitConsomme.name}Repository` as const;

const JWT_SECRET = 'test-secret-retrait-jest';

// ─── Cycles simulés ───────────────────────────────────────────────────────────
interface CycleTest {
  id: number;
  statut: StatutCycle;
  boucle: boolean;
  /** Cotisations versées pour ce cycle. */
  verse: number;
  fonds: number;
  retire?: number;
  enAttente?: number;
}

/** Cycles du membre, comme la requête de `etatsCyclesRetrait` les renverrait. */
let cyclesTest: CycleTest[] = [];

const EN_COURS_NON_BOUCLE = 1;
const EN_COURS_BOUCLE = 2;
const TERMINE = 3;

/** Cycle en cours non bouclé (1), terminé non bouclé (3) : 1 000 libres chacun. */
function cyclesParDefaut(): CycleTest[] {
  return [
    {
      id: EN_COURS_NON_BOUCLE,
      statut: StatutCycle.EN_COURS,
      boucle: false,
      verse: 1500,
      fonds: 500,
    },
    {
      id: TERMINE,
      statut: StatutCycle.TERMINE,
      boucle: false,
      verse: 1500,
      fonds: 500,
    },
  ];
}

function lignesCycles() {
  return cyclesTest.map((c) => ({
    id: c.id,
    numero: c.id,
    date_debut: '2026-12-01',
    date_fin: '2026-12-31',
    statut: c.statut,
    boucle: c.boucle,
    verse: String(c.verse),
    fonds: String(c.fonds),
    retire: String(c.retire ?? 0),
    en_attente: String(c.enAttente ?? 0),
  }));
}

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
    soldeCotisation: 2000,
    soldeEpargne: 0,
    soldeBloque: 0,
    ...overrides,
  });
}

/** Réponses de ParametreSysteme : taux de cotisation fournis, le reste absent. */
function definirTaux({
  penalite,
  retenue,
}: {
  penalite?: number;
  retenue?: number;
}) {
  const valeurs: Record<string, number | undefined> = {
    penalite_retrait_cotisation: penalite,
    retenue_retrait_cotisation: retenue,
  };
  return (cle: string): Promise<number> => {
    const v = valeurs[cle];
    return v === undefined
      ? Promise.reject(new Error('absent'))
      : Promise.resolve(v);
  };
}

/** Faux EntityManager : portefeuille, retraits en attente, cycles, jeton. */
function fabriqueManager(
  portefeuille: Portefeuille | null,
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
    createQueryBuilder: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({ total: String(retraitReserve) }),
    }),
  };
  const portefeuilleRepoInternal = {
    createQueryBuilder: jest.fn().mockReturnValue({
      setLock: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(portefeuille),
    }),
  };
  const jetonConsommeRepoInternal = {
    create: jest.fn((data: Partial<JetonRetraitConsomme>) => ({ ...data })),
    save: jetonConsommeSave,
  };
  const getRepository = jest.fn().mockImplementation((entity: unknown) => {
    const name = (entity as { name?: string }).name ?? String(entity);
    if (name === 'Transaction') return txRepoInternal;
    if (name === 'Portefeuille') return portefeuilleRepoInternal;
    if (name === 'JetonRetraitConsomme') return jetonConsommeRepoInternal;
    return {};
  });
  const query = jest.fn(() => Promise.resolve(lignesCycles()));
  return { getRepository, query, _txRepo: txRepoInternal };
}

// ─── RetraitService ───────────────────────────────────────────────────────────
describe('RetraitService', () => {
  let service: RetraitService;
  let fedapayFaux: FedapayClientFaux;
  let jwtService: JwtService;
  let txRepoMock: {
    save: jest.Mock;
    manager: {
      transaction: jest.Mock;
      getRepository?: jest.Mock;
      query?: jest.Mock;
    };
  };
  let membreRepoMock: { findOneBy: jest.Mock };
  let parametresMock: { getNumber: jest.Mock };
  /** Transactions sauvegardées dans la transaction DB (retrait créé). */
  let creees: Partial<Transaction>[];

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

  function definirTauxTest(taux: { penalite?: number; retenue?: number }) {
    parametresMock.getNumber.mockImplementation(definirTaux(taux));
  }

  /** Simule la transaction DB de `creer()` (et le manager de `apercu()`). */
  function configurer({
    soldeCotisation = 2000,
    soldeBloque = 0,
    retraitReserve = 0,
    jetonConsommeSave,
  }: {
    soldeCotisation?: number;
    soldeBloque?: number;
    retraitReserve?: number;
    jetonConsommeSave?: jest.Mock;
  } = {}) {
    const portefeuille = fabriquePortefeuille({ soldeCotisation, soldeBloque });
    txRepoMock.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => Promise<void>) => {
        const manager = fabriqueManager(
          portefeuille,
          retraitReserve,
          jetonConsommeSave,
        );
        manager._txRepo.save.mockImplementation((tx: Partial<Transaction>) => {
          creees.push(tx);
          return Promise.resolve({ ...tx, id: 42 } as Transaction);
        });
        await cb(manager);
      },
    );
    const lecture = fabriqueManager(portefeuille, retraitReserve);
    txRepoMock.manager.getRepository = lecture.getRepository;
    txRepoMock.manager.query = lecture.query;
  }

  beforeEach(async () => {
    fedapayFaux = new FedapayClientFaux();
    fedapayFaux.definirIdFedapayPayout('PO_TEST');
    creees = [];
    cyclesTest = cyclesParDefaut();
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
    parametresMock = {
      getNumber: jest
        .fn()
        .mockImplementation(definirTaux({ penalite: 0, retenue: 0 })),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [JwtModule.register({ secret: JWT_SECRET })],
      providers: [
        fournisseurPaysServiceFaux,
        RetraitService,
        fournisseurPlafondKycFaux,
        { provide: TX_REPO_TOKEN, useValue: txRepoMock },
        { provide: MEMBRE_REPO_TOKEN, useValue: membreRepoMock },
        { provide: PORTEFEUILLE_REPO_TOKEN, useValue: {} },
        { provide: ECRITURE_REPO_TOKEN, useValue: {} },
        { provide: JETON_CONSOMME_REPO_TOKEN, useValue: {} },
        { provide: FEDAPAY_CLIENT, useValue: fedapayFaux },
        { provide: NotificationService, useValue: { create: jest.fn() } },
        { provide: ParametreSystemeService, useValue: parametresMock },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<RetraitService>(RetraitService);
    jwtService = module.get<JwtService>(JwtService);
    configurer();
  });

  // ─── Jeton ────────────────────────────────────────────────────────────────
  it('rejette un jeton expiré (401)', () => {
    expect(() =>
      service.verifierEtConsommerJetonRetrait(signerJeton(1, '-1s'), 1),
    ).toThrow(UnauthorizedException);
  });

  it('rejette un jeton signé pour un autre membre (401)', () => {
    expect(() =>
      service.verifierEtConsommerJetonRetrait(signerJeton(99), 1),
    ).toThrow(UnauthorizedException);
  });

  it('rejette un jeton avec une audience incorrecte (401)', () => {
    const jeton = jwtService.sign(
      { sub: 1, purpose: 'retrait' },
      { secret: JWT_SECRET, expiresIn: '5m', audience: 'tontine-access' },
    );
    expect(() => service.verifierEtConsommerJetonRetrait(jeton, 1)).toThrow(
      UnauthorizedException,
    );
  });

  it('rejette un jeton rejoué (401)', async () => {
    const erreur = new Error('duplicate key value violates unique constraint');
    configurer({ jetonConsommeSave: jest.fn().mockRejectedValue(erreur) });
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 200,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('deux demandes simultanées avec le même jeton : une seule passe', async () => {
    let premier = true;
    const save = jest.fn().mockImplementation(() => {
      if (premier) {
        premier = false;
        return Promise.resolve({ id: 1, jti: 'jti' });
      }
      return Promise.reject(new Error('duplicate key'));
    });
    configurer({ jetonConsommeSave: save });
    const jeton = signerJeton(1);
    const resultats = await Promise.allSettled([
      service.creer(1, { cycleId: TERMINE, montant: 100, jetonRetrait: jeton }),
      service.creer(1, { cycleId: TERMINE, montant: 100, jetonRetrait: jeton }),
    ]);
    expect(resultats.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const echec = resultats.find((r) => r.status === 'rejected');
    expect(echec?.status === 'rejected' && echec.reason).toBeInstanceOf(
      UnauthorizedException,
    );
  });

  // ─── Demande ──────────────────────────────────────────────────────────────
  it('rejette si ni montant ni total, ou les deux (400)', async () => {
    await expect(
      service.creer(1, { cycleId: TERMINE, jetonRetrait: signerJeton(1) }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 100,
        total: true,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('cycle inconnu ou d’un autre membre (404)', async () => {
    await expect(
      service.creer(1, {
        cycleId: 999,
        montant: 100,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('cycle sans argent disponible (422)', async () => {
    cyclesTest = [{ ...cyclesParDefaut()[1], retire: 1000 }];
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        total: true,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow("plus d'argent disponible");
  });

  it('un retrait est déjà en cours (409)', async () => {
    configurer({ retraitReserve: 200 });
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 100,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('retrait total refusé si des fonds sont bloqués (422)', async () => {
    configurer({ soldeBloque: 300 });
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        total: true,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow('fonds sont bloqués');
  });

  // ─── Règles par cycle ─────────────────────────────────────────────────────
  it('retrait partiel refusé sur le cycle en cours non bouclé (400)', async () => {
    await expect(
      service.creer(1, {
        cycleId: EN_COURS_NON_BOUCLE,
        montant: 100,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow('seul « Tout retirer »');
  });

  it('retrait partiel sur un cycle terminé : relié au cycle, sans malus', async () => {
    const { transaction } = await service.creer(1, {
      cycleId: TERMINE,
      montant: 400,
      jetonRetrait: signerJeton(1),
    });
    expect(transaction.type).toBe(TypeTransaction.RETRAIT);
    expect(transaction.statut).toBe(StatutTransaction.EN_ATTENTE);
    expect(creees[0]).toMatchObject({
      montant: 400,
      estRetraitTotal: false,
      estAnticipe: false,
      montantRetenu: 0,
      cycle: { id: TERMINE },
    });
  });

  it('retrait partiel permis sur le cycle en cours déjà bouclé', async () => {
    cyclesTest = [
      {
        id: EN_COURS_BOUCLE,
        statut: StatutCycle.EN_COURS,
        boucle: true,
        verse: 31000,
        fonds: 1000,
      },
    ];
    configurer({ soldeCotisation: 30000 });
    await service.creer(1, {
      cycleId: EN_COURS_BOUCLE,
      montant: 5000,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({ montant: 5000, estAnticipe: false });
  });

  it('montant supérieur à l’argent du cycle choisi (422), même si d’autres cycles en ont', async () => {
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 1500,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow("l'argent disponible de ce cycle");
  });

  it('« Tout retirer » le cycle en cours : tout son argent (sans le fonds), retrait anticipé, aucune pénalité à 0 %', async () => {
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    await service.creer(1, {
      cycleId: EN_COURS_NON_BOUCLE,
      total: true,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({
      montant: 1000,
      estRetraitTotal: true,
      estAnticipe: true,
      montantRetenu: 0,
      tauxRetenue: 0,
      cycle: { id: EN_COURS_NON_BOUCLE },
    });
    expect(payout.mock.calls[0][0].montant).toBe(1000);
  });

  it('pénalité remise à 5 % : retenue sur le cycle en cours vidé, déduite du versement', async () => {
    definirTauxTest({ penalite: 5, retenue: 0 });
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    await service.creer(1, {
      cycleId: EN_COURS_NON_BOUCLE,
      total: true,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({ montantRetenu: 50, tauxRetenue: 5 });
    expect(payout.mock.calls[0][0].montant).toBe(950);
  });

  it('pénalité à 5 % : rien sur un cycle terminé, même non bouclé', async () => {
    definirTauxTest({ penalite: 5, retenue: 0 });
    await service.creer(1, {
      cycleId: TERMINE,
      total: true,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({ montantRetenu: 0, estAnticipe: false });
  });

  it('retenue sur cycle fini (si remise) : arrondie au supérieur', async () => {
    definirTauxTest({ penalite: 0, retenue: 2.75 });
    await service.creer(1, {
      cycleId: TERMINE,
      montant: 1000,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({ montantRetenu: 28 });
  });

  it('échoue si le taux manque dans ParametreSysteme (aucun taux en dur)', async () => {
    definirTauxTest({ retenue: 0 });
    await expect(
      service.creer(1, {
        cycleId: EN_COURS_NON_BOUCLE,
        total: true,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow('absent');
  });

  it('422 si la retenue absorbe tout le montant (net ≤ 0)', async () => {
    definirTauxTest({ penalite: 100, retenue: 0 });
    await expect(
      service.creer(1, {
        cycleId: EN_COURS_NON_BOUCLE,
        total: true,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow('Montant trop faible');
  });

  it('garde-fou : jamais plus que le solde de cotisation du membre', async () => {
    configurer({ soldeCotisation: 600 });
    await service.creer(1, {
      cycleId: TERMINE,
      total: true,
      jetonRetrait: signerJeton(1),
    });
    expect(creees[0]).toMatchObject({ montant: 600 });
  });

  // ─── FedaPay ──────────────────────────────────────────────────────────────
  it('moyen de paiement choisi : envoyé à FedaPay (mode) et gardé sur la transaction', async () => {
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    const { transaction } = await service.creer(1, {
      cycleId: TERMINE,
      montant: 500,
      jetonRetrait: signerJeton(1),
      moyenPaiementId: MOYEN_RETRAIT_TEST.id,
    });
    expect(payout.mock.calls[0][0].mode).toBe('mtn_open');
    expect(payout.mock.calls[0][0].client.pays.code).toBe('BJ');
    expect(transaction.moyenPaiement).toEqual({ id: MOYEN_RETRAIT_TEST.id });
  });

  it('sans moyen choisi : aucun mode envoyé (FedaPay détecte l’opérateur)', async () => {
    const payout = jest.spyOn(fedapayFaux, 'creerEtEnvoyerPayout');
    await service.creer(1, {
      cycleId: TERMINE,
      montant: 500,
      jetonRetrait: signerJeton(1),
    });
    expect(payout.mock.calls[0][0].mode).toBeUndefined();
  });

  it('marque la transaction ECHOUE si FedaPay échoue', async () => {
    jest
      .spyOn(fedapayFaux, 'creerEtEnvoyerPayout')
      .mockRejectedValue(new Error('FedaPay indisponible'));
    jest.spyOn(service['logger'], 'error').mockImplementation();
    const sauvees: Transaction[] = [];
    txRepoMock.save.mockImplementation((tx: Partial<Transaction>) => {
      sauvees.push({ ...tx } as Transaction);
      return Promise.resolve(tx as Transaction);
    });
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 500,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(sauvees.some((t) => t.statut === StatutTransaction.ECHOUE)).toBe(
      true,
    );
  });

  it('422 si FedaPay refuse le retrait', async () => {
    jest
      .spyOn(fedapayFaux, 'creerEtEnvoyerPayout')
      .mockRejectedValue(new RetraitRefuseError());
    jest.spyOn(service['logger'], 'error').mockImplementation();
    await expect(
      service.creer(1, {
        cycleId: TERMINE,
        montant: 500,
        jetonRetrait: signerJeton(1),
      }),
    ).rejects.toThrow('Votre argent reste sur votre compte');
  });

  it('calcule les frais correctement', () => {
    expect(service.calculerFraisRetrait(1000, 1.5)).toBe(15);
    expect(service.calculerFraisRetrait(500, 0)).toBe(0);
    expect(service.calculerFraisRetrait(333, 10)).toBe(33);
  });

  // ─── Aperçu et liste des cycles ───────────────────────────────────────────
  describe('apercu()', () => {
    it('cycle en cours vidé : ferme le cycle, anticipé, aucune pénalité à 0 %', async () => {
      expect(
        await service.apercu(1, { cycleId: EN_COURS_NON_BOUCLE, total: true }),
      ).toEqual({
        cycleId: EN_COURS_NON_BOUCLE,
        montant: 1000,
        tauxApplicable: 0,
        estAnticipe: true,
        fermeLeCycle: true,
        retenue: 0,
        frais: 0,
        netEstime: 1000,
        estRealisable: true,
      });
    });

    it('pénalité à 5 % : annoncée dans l’aperçu', async () => {
      definirTauxTest({ penalite: 5, retenue: 0 });
      expect(
        await service.apercu(1, { cycleId: EN_COURS_NON_BOUCLE, total: true }),
      ).toMatchObject({ tauxApplicable: 5, retenue: 50, netEstime: 950 });
    });

    it('cycle terminé : partiel permis, le cycle ne se ferme pas', async () => {
      expect(
        await service.apercu(1, { cycleId: TERMINE, montant: 300 }),
      ).toMatchObject({
        montant: 300,
        estAnticipe: false,
        fermeLeCycle: false,
        netEstime: 300,
      });
    });

    it('mêmes refus que le retrait réel', async () => {
      await expect(
        service.apercu(1, { cycleId: EN_COURS_NON_BOUCLE, montant: 100 }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.apercu(1, { cycleId: TERMINE, montant: 5000 }),
      ).rejects.toThrow(UnprocessableEntityException);
      await expect(service.apercu(1, { cycleId: TERMINE })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('cyclesRetirables()', () => {
    it('seulement les cycles avec de l’argent, et ce que chacun permet', async () => {
      cyclesTest = [
        ...cyclesParDefaut(),
        {
          id: 4,
          statut: StatutCycle.TERMINE,
          boucle: true,
          verse: 1500,
          fonds: 500,
          retire: 1000,
        },
      ];
      expect(await service.cyclesRetirables(1)).toEqual([
        expect.objectContaining({
          cycleId: EN_COURS_NON_BOUCLE,
          retraitPartielPermis: false,
          fermeraLeCycle: true,
          disponible: 1000,
          fondsCaisse: 500,
        }),
        expect.objectContaining({
          cycleId: TERMINE,
          retraitPartielPermis: true,
          fermeraLeCycle: false,
          disponible: 1000,
        }),
      ]);
    });

    it('un retrait en attente réduit l’argent de son cycle', async () => {
      cyclesTest = [{ ...cyclesParDefaut()[1], enAttente: 400 }];
      expect((await service.cyclesRetirables(1))[0].disponible).toBe(600);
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

// ─── TransactionService.confirmerRetrait ──────────────────────────────────────
describe('TransactionService.confirmerRetrait', () => {
  let transactionService: TransactionService;
  let notifMock: { create: jest.Mock };

  beforeEach(async () => {
    notifMock = { create: jest.fn().mockResolvedValue(undefined) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        TransactionService,
        {
          provide: `${Transaction.name}Repository`,
          useValue: { findOne: jest.fn(), save: jest.fn(), update: jest.fn() },
        },
        { provide: FEDAPAY_CLIENT, useValue: new FedapayClientFaux() },
        { provide: NotificationService, useValue: notifMock },
      ],
    }).compile();
    transactionService = module.get<TransactionService>(TransactionService);
  });

  /** Faux EntityManager de `confirmer()` pour un retrait de cotisation. */
  function fabriqueManagerConfirmer(tx: Transaction) {
    const ecritures: EcritureComptable[] = [];
    const caisses: CaisseApplication[] = [];
    const qbRecalcul = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getRawOne: jest.fn().mockResolvedValue({}),
    };
    const ecritureRepo = {
      create: jest.fn(
        (data: Partial<EcritureComptable>) =>
          ({ ...data }) as EcritureComptable,
      ),
      save: jest.fn((e: EcritureComptable) => {
        ecritures.push(e);
        return Promise.resolve({ ...e, id: ecritures.length });
      }),
      createQueryBuilder: jest.fn().mockReturnValue(qbRecalcul),
    };
    const caisseRepo = {
      create: jest.fn(
        (data: Partial<CaisseApplication>) =>
          ({ ...data }) as CaisseApplication,
      ),
      save: jest.fn((c: CaisseApplication) => {
        caisses.push(c);
        return Promise.resolve(c);
      }),
    };
    /** Mises à jour demandées (cycle fermé, jours perdus). */
    const majCycle = { set: jest.fn(), affected: 1 };
    const majJours = { set: jest.fn() };
    const fabriqueMaj = (cible: { set: jest.Mock; affected?: number }) => ({
      createQueryBuilder: jest.fn().mockReturnValue({
        update: jest.fn().mockReturnThis(),
        set: jest.fn(function (this: unknown, v: unknown) {
          cible.set(v);
          return this;
        }),
        where: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: cible.affected ?? 0 }),
      }),
    });
    const repos: Record<string, unknown> = {
      Transaction: {
        findOne: jest.fn().mockResolvedValue(tx),
        save: jest.fn((t: Transaction) => Promise.resolve(t)),
      },
      EcritureComptable: ecritureRepo,
      CaisseApplication: caisseRepo,
      Portefeuille: {
        ...verrouPortefeuilleFaux,
        update: jest.fn().mockResolvedValue(undefined),
      },
      Cycle: fabriqueMaj(majCycle),
      JourCotisation: fabriqueMaj(majJours),
    };
    const getRepository = jest.fn((entity: { name: string }) => {
      return repos[entity.name] ?? {};
    });
    return { getRepository, ecritures, caisses, majCycle, majJours };
  }

  function fabriqueTransaction(
    overrides: Partial<Transaction> = {},
  ): Transaction {
    return Object.assign(new Transaction(), {
      id: 1,
      type: TypeTransaction.RETRAIT,
      montant: 1000,
      fraisFedapay: 0,
      referenceUnique: 'TX-1-20261201-abcd1234',
      idFedapay: 'PO100',
      statut: StatutTransaction.EN_ATTENTE,
      joursCibles: null,
      estRetraitTotal: false,
      dateOperation: new Date('2026-12-10T10:00:00Z'),
      membre: { id: 1 },
      cycle: { id: 7, statut: StatutCycle.TERMINE },
      ...overrides,
    });
  }

  const confirmer = (manager: ReturnType<typeof fabriqueManagerConfirmer>) =>
    transactionService.confirmer(
      1,
      manager as unknown as Parameters<typeof transactionService.confirmer>[1],
    );

  it('pénalité figée : RETRAIT = montant − pénalité, PENALITE_COTISATION + caisse penalite, reliées au cycle', async () => {
    const manager = fabriqueManagerConfirmer(
      fabriqueTransaction({
        montantRetenu: 50,
        tauxRetenue: 5,
        estAnticipe: true,
      }),
    );
    await confirmer(manager);
    const retrait = manager.ecritures.find(
      (e) => e.type === TypeEcriture.RETRAIT,
    );
    const penalite = manager.ecritures.find(
      (e) => e.type === TypeEcriture.PENALITE_COTISATION,
    );
    expect(retrait).toMatchObject({ montant: 950, cycle: { id: 7 } });
    expect(penalite).toMatchObject({ montant: 50, cycle: { id: 7 } });
    expect(manager.caisses).toHaveLength(1);
    expect(manager.caisses[0].source).toBe(SourceCaisse.PENALITE);
  });

  it('retenue sur un cycle fini : RETENUE_COTISATION + caisse retenue_cotisation', async () => {
    const manager = fabriqueManagerConfirmer(
      fabriqueTransaction({
        montantRetenu: 28,
        tauxRetenue: 2.75,
        estAnticipe: false,
      }),
    );
    await confirmer(manager);
    expect(
      manager.ecritures.find((e) => e.type === TypeEcriture.RETENUE_COTISATION)!
        .montant,
    ).toBe(28);
    expect(manager.caisses[0].source).toBe(SourceCaisse.RETENUE_COTISATION);
  });

  it('sans retenue : une seule écriture RETRAIT, jamais de libération du fonds', async () => {
    const manager = fabriqueManagerConfirmer(
      fabriqueTransaction({ estRetraitTotal: true }),
    );
    await confirmer(manager);
    expect(manager.ecritures.map((e) => e.type)).toEqual([
      TypeEcriture.RETRAIT,
    ]);
    expect(manager.caisses).toHaveLength(0);
  });

  it('cycle terminé : rien n’est fermé', async () => {
    const manager = fabriqueManagerConfirmer(fabriqueTransaction());
    await confirmer(manager);
    expect(manager.majCycle.set).not.toHaveBeenCalled();
    expect(manager.majJours.set).not.toHaveBeenCalled();
  });

  it('cycle encore en cours : fermé au jour de la demande, jours non payés perdus', async () => {
    const manager = fabriqueManagerConfirmer(
      fabriqueTransaction({
        estRetraitTotal: true,
        cycle: { id: 7, statut: StatutCycle.EN_COURS } as Transaction['cycle'],
      }),
    );
    await confirmer(manager);
    expect(manager.majCycle.set).toHaveBeenCalledWith({
      statut: StatutCycle.TERMINE,
      fermeLe: '2026-12-10',
    });
    expect(manager.majJours.set).toHaveBeenCalledWith({
      statut: StatutJourCotisation.PERDU,
    });
    expect(notifMock.create).toHaveBeenCalled();
  });

  it("webhook de retrait rejoué : rien n'est refait (idempotence)", async () => {
    const manager = fabriqueManagerConfirmer(
      fabriqueTransaction({ statut: StatutTransaction.REUSSI }),
    );
    await confirmer(manager);
    expect(manager.ecritures).toHaveLength(0);
  });
});
