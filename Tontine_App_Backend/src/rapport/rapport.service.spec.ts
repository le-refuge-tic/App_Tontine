/**
 * Tests unitaires de RapportService.
 *
 * Stratégie :
 * - moisLocal() et dateLocaleISO() sont testées directement (fonctions pures, sans base).
 * - rapport() est testée avec un mock du Repository<EcritureComptable> :
 *   on contrôle les écritures retournées par getMany() et on vérifie les
 *   filtres appliqués (type, totaux).
 */

import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { RapportService } from './rapport.service';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { Epargne } from '../epargne/entities/epargne.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { SensEcriture, TypeEcriture } from '../common/enums';
import { dateLocaleISO, moisLocal } from '../common/utils/dates.util';
import { fournisseurPaysServiceFaux } from '../pays/pays-service.faux';

const ECRITURE_REPO_TOKEN = `${EcritureComptable.name}Repository`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fabriqueEcriture(
  overrides: Partial<EcritureComptable>,
): EcritureComptable {
  return Object.assign(new EcritureComptable(), {
    id: 1,
    type: TypeEcriture.COTISATION,
    montant: 500,
    sens: SensEcriture.CREDIT,
    description: 'test',
    date: new Date('2026-11-15T10:00:00Z'),
    cycle: null,
    transaction: null,
    ...overrides,
  });
}

function fabriqueQb(ecritures: EcritureComptable[]) {
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(ecritures),
  };
  return qb;
}

// ─── Tests moisLocal / dateLocaleISO (fonctions pures) ────────────────────────

describe('moisLocal (fonction pure, fuseau du pays)', () => {
  /** Africa/Porto-Novo = UTC+1 fixe ; Africa/Abidjan = UTC+0 fixe. */
  const PN = 'Africa/Porto-Novo';
  const ABJ = 'Africa/Abidjan';

  it('30 nov 22h30 UTC  →  30 nov 23h30 Porto-Novo  →  2026-11', () => {
    expect(moisLocal(PN, new Date('2026-11-30T22:30:00Z'))).toBe('2026-11');
  });

  it('30 nov 23h30 UTC  →  01 déc 00h30 Porto-Novo  →  2026-12', () => {
    expect(moisLocal(PN, new Date('2026-11-30T23:30:00Z'))).toBe('2026-12');
  });

  it('01 déc 00h10 Porto-Novo (= 30 nov 23h10 UTC)  →  2026-12', () => {
    expect(moisLocal(PN, new Date('2026-11-30T23:10:00Z'))).toBe('2026-12');
  });

  it('minuit pile UTC  →  01h00 Porto-Novo  →  même mois', () => {
    expect(moisLocal(PN, new Date('2026-12-01T00:00:00Z'))).toBe('2026-12');
  });

  it('30 nov 23h30 UTC  →  encore novembre à Abidjan (UTC+0)', () => {
    expect(moisLocal(ABJ, new Date('2026-11-30T23:30:00Z'))).toBe('2026-11');
  });

  it('dateLocaleISO : même instant, date différente selon le pays', () => {
    const instant = new Date('2026-11-30T23:30:00Z');
    expect(dateLocaleISO(PN, instant)).toBe('2026-12-01');
    expect(dateLocaleISO(ABJ, instant)).toBe('2026-11-30');
  });

  it('dateLocaleISO : 31 déc 23h30 UTC → nouvelle année à Porto-Novo', () => {
    expect(dateLocaleISO(PN, new Date('2026-12-31T23:30:00Z'))).toBe(
      '2027-01-01',
    );
  });
});

// ─── Tests RapportService.rapport() ──────────────────────────────────────────

describe('RapportService', () => {
  let service: RapportService;
  let ecritureRepoMock: { createQueryBuilder: jest.Mock };

  beforeEach(async () => {
    ecritureRepoMock = { createQueryBuilder: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        fournisseurPaysServiceFaux,
        RapportService,
        { provide: ECRITURE_REPO_TOKEN, useValue: ecritureRepoMock },
      ],
    }).compile();

    service = module.get<RapportService>(RapportService);
  });

  // ─── Validation du paramètre mois ────────────────────────────────────────

  it('rejette un format de mois invalide (400)', async () => {
    await expect(service.rapport(1, '2026-1')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.rapport(1, '26-11')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.rapport(1, '2026/11')).rejects.toThrow(
      BadRequestException,
    );
  });

  // ─── Écriture avec cycle classée dans le mois du cycle ───────────────────

  it('écriture avec cycle classée dans le mois du cycle, même si datée du mois suivant', async () => {
    // Rattrapage : écriture de cotisation datée de décembre, cycle de novembre.
    const cycle = Object.assign(new Cycle(), {
      id: 1,
      dateDebut: '2026-11-01',
    });
    const ecritureRattrapage = fabriqueEcriture({
      id: 10,
      type: TypeEcriture.COTISATION,
      sens: SensEcriture.CREDIT,
      montant: 500,
      date: new Date('2026-12-05T10:00:00Z'), // payé en décembre
      cycle, // mais appartient au cycle de novembre
    });

    const qb = fabriqueQb([ecritureRattrapage]);
    ecritureRepoMock.createQueryBuilder.mockReturnValue(qb);

    const rapport = await service.rapport(1, '2026-11');

    // La requête doit filtrer sur cycle.date_debut LIKE '2026-11-%'
    // (CAST(cycle.date_debut AS text) LIKE :moisLike depuis la correction M1).
    const appelsAndWhere = qb.andWhere.mock.calls as [
      string,
      Record<string, string>,
    ][];
    const appelFuseau = appelsAndWhere.find(([sql]) =>
      sql.includes('cycle.date_debut'),
    );
    expect(appelFuseau).toBeDefined();
    expect(appelFuseau![1]).toMatchObject({ moisLike: '2026-11-%' });

    // Le rapport retourne bien cette écriture
    expect(rapport.ecritures).toHaveLength(1);
    expect(rapport.ecritures[0].id).toBe(10);
    expect(rapport.totaux.cotise).toBe(500);
  });

  // ─── Total retiré : liberation_fonds exclu ────────────────────────────────

  it('total retiré exclut liberation_fonds', async () => {
    const ecritureRetrait = fabriqueEcriture({
      id: 20,
      type: TypeEcriture.RETRAIT,
      sens: SensEcriture.DEBIT,
      montant: 1000,
    });
    const ecritureLib = fabriqueEcriture({
      id: 21,
      type: TypeEcriture.LIBERATION_FONDS,
      sens: SensEcriture.DEBIT,
      montant: 500,
    });

    ecritureRepoMock.createQueryBuilder.mockReturnValue(
      fabriqueQb([ecritureRetrait, ecritureLib]),
    );

    const rapport = await service.rapport(1, '2026-11');

    // liberation_fonds visible dans la liste "tout"
    expect(rapport.ecritures).toHaveLength(2);
    // mais pas dans le total retiré
    expect(rapport.totaux.retire).toBe(1000);
  });

  // ─── Filtre "retraits" : liberation_fonds exclu ───────────────────────────

  it("filtre retraits n'envoie pas liberation_fonds à la DB", async () => {
    const qb = fabriqueQb([]);
    ecritureRepoMock.createQueryBuilder.mockReturnValue(qb);

    await service.rapport(1, '2026-11', 'retraits');

    // andWhere doit avoir été appelé avec e.type = 'retrait' (pas liberation_fonds)
    const appelsAndWhere = qb.andWhere.mock.calls as [
      string,
      Record<string, unknown>,
    ][];
    // Les paramètres peuvent être des listes (filtre `IN`) : on les aplatit.
    const tousParams = appelsAndWhere.flatMap(([, params]) =>
      Object.values(params).flat(),
    );
    expect(tousParams).toContain(TypeEcriture.RETRAIT);
    // La pénalité / retenue d'un retrait de cotisation fait partie des retraits.
    expect(tousParams).toContain(TypeEcriture.PENALITE_COTISATION);
    // liberation_fonds ne doit pas apparaître dans les paramètres du filtre
    expect(tousParams).not.toContain(TypeEcriture.LIBERATION_FONDS);
  });

  // ─── Filtre "cotisations" ─────────────────────────────────────────────────

  it('filtre cotisations ajoute andWhere sur TypeEcriture.COTISATION', async () => {
    const qb = fabriqueQb([]);
    ecritureRepoMock.createQueryBuilder.mockReturnValue(qb);

    await service.rapport(1, '2026-11', 'cotisations');

    const appelsAndWhere = qb.andWhere.mock.calls as [
      string,
      Record<string, unknown>,
    ][];
    const appelType = appelsAndWhere.find(([, params]) =>
      Object.values(params).includes(TypeEcriture.COTISATION),
    );
    expect(appelType).toBeDefined();
  });

  // ─── Totaux calculés correctement ────────────────────────────────────────

  it('calcule correctement tous les totaux', async () => {
    const ecritures = [
      fabriqueEcriture({
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 300,
      }),
      fabriqueEcriture({
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 200,
      }),
      fabriqueEcriture({
        type: TypeEcriture.RETRAIT,
        sens: SensEcriture.DEBIT,
        montant: 400,
      }),
      fabriqueEcriture({
        type: TypeEcriture.LIBERATION_FONDS,
        sens: SensEcriture.DEBIT,
        montant: 100,
      }),
      fabriqueEcriture({
        type: TypeEcriture.FONDS_CAISSE,
        sens: SensEcriture.DEBIT,
        montant: 50,
      }),
    ];

    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));

    const rapport = await service.rapport(1, '2026-11');

    expect(rapport.totaux.cotise).toBe(500); // 300 + 200
    expect(rapport.totaux.retire).toBe(400); // liberation_fonds exclu
    expect(rapport.totaux.fondsRetenu).toBe(50);
  });

  // ─── Expression SQL fuseau : vérification des paramètres passés ──────────

  it('passe moisLike, mois et le fuseau du membre à la requête SQL', async () => {
    const qb = fabriqueQb([]);
    ecritureRepoMock.createQueryBuilder.mockReturnValue(qb);

    await service.rapport(1, '2026-11');

    const appelsAndWhere = qb.andWhere.mock.calls as [
      string,
      Record<string, string>,
    ][];
    // Le premier andWhere contient la condition de regroupement par mois
    const appelFuseau = appelsAndWhere.find(([sql]) =>
      sql.includes('AT TIME ZONE :fuseau'),
    );
    expect(appelFuseau).toBeDefined();
    expect(appelFuseau![1]).toMatchObject({
      moisLike: '2026-11-%',
      mois: '2026-11',
      fuseau: 'Africa/Porto-Novo',
    });
  });

  // ─── Libellés des écritures épargne ──────────────────────────────────────

  it('libellés : Dépôt épargne, Retrait épargne, Pénalité : objectif non atteint, Retenue de tenue du fonds', async () => {
    const ecritures = [
      fabriqueEcriture({
        id: 30,
        type: TypeEcriture.EPARGNE,
        sens: SensEcriture.CREDIT,
        montant: 5000,
        description: 'Dépôt épargne',
      }),
      fabriqueEcriture({
        id: 31,
        type: TypeEcriture.RETRAIT_EPARGNE,
        sens: SensEcriture.DEBIT,
        montant: 4750,
        description: 'Retrait épargne',
      }),
      fabriqueEcriture({
        id: 32,
        type: TypeEcriture.PENALITE,
        sens: SensEcriture.DEBIT,
        montant: 250,
        description: 'Pénalité : objectif non atteint',
      }),
      fabriqueEcriture({
        id: 33,
        type: TypeEcriture.RETENUE_EPARGNE,
        sens: SensEcriture.DEBIT,
        montant: 138,
        description: 'Retenue de tenue du fonds',
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');
    const descs = rapport.ecritures.map((e) => e.description);
    expect(descs).toContain('Dépôt épargne');
    expect(descs).toContain('Retrait épargne');
    expect(descs).toContain('Pénalité : objectif non atteint');
    expect(descs).toContain('Retenue de tenue du fonds');
  });

  // ─── Total retiré cotisation inchangé par un retrait d'épargne ───────────

  it("un retrait d'épargne n'affecte pas le total retiré de cotisation", async () => {
    const ecritures = [
      // Retrait de cotisation classique → compte dans retire.
      fabriqueEcriture({
        id: 40,
        type: TypeEcriture.RETRAIT,
        sens: SensEcriture.DEBIT,
        montant: 3000,
      }),
      // Retrait d'épargne (net versé) → NE compte PAS dans retire.
      fabriqueEcriture({
        id: 41,
        type: TypeEcriture.RETRAIT_EPARGNE,
        sens: SensEcriture.DEBIT,
        montant: 4750,
      }),
      // Pénalité épargne → NE compte PAS dans retire.
      fabriqueEcriture({
        id: 42,
        type: TypeEcriture.PENALITE,
        sens: SensEcriture.DEBIT,
        montant: 250,
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');
    // Seul le retrait de cotisation doit figurer dans retire.
    expect(rapport.totaux.retire).toBe(3000);
    // La somme épargne retirée est bien comptée séparément.
    expect(rapport.totaux.epargneRetire).toBe(5000); // 4750 + 250
  });

  // ─── Total épargne déposée séparé du total cotisation ────────────────────

  it('total épargneDepose est séparé du total cotise', async () => {
    const ecritures = [
      fabriqueEcriture({
        id: 50,
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 1000,
      }),
      fabriqueEcriture({
        id: 51,
        type: TypeEcriture.EPARGNE,
        sens: SensEcriture.CREDIT,
        montant: 2000,
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');
    expect(rapport.totaux.cotise).toBe(1000);
    expect(rapport.totaux.epargneDepose).toBe(2000);
    // Les deux totaux sont indépendants.
    expect(rapport.totaux.cotise + rapport.totaux.epargneDepose).toBe(3000);
  });

  // ─── projetNom (prompt 7) ─────────────────────────────────────────────────

  it("projetNom present pour les ecritures d'epargne (via transaction.epargne)", async () => {
    const transaction60 = Object.assign(new Transaction(), {
      id: 60,
      epargne: Object.assign(new Epargne(), { id: 1, nom: 'Achat moto' }),
    });
    const transaction61 = Object.assign(new Transaction(), {
      id: 61,
      epargne: Object.assign(new Epargne(), { id: 2, nom: 'Achat terrain' }),
    });
    const ecritures = [
      fabriqueEcriture({
        id: 60,
        type: TypeEcriture.EPARGNE,
        sens: SensEcriture.CREDIT,
        montant: 5000,
        transaction: transaction60,
      }),
      fabriqueEcriture({
        id: 61,
        type: TypeEcriture.RETRAIT_EPARGNE,
        sens: SensEcriture.DEBIT,
        montant: 4750,
        transaction: transaction61,
      }),
      // Écriture de cotisation : pas de transaction ni d'épargne → projetNom null
      fabriqueEcriture({
        id: 62,
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 500,
        transaction: null,
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');

    expect(rapport.ecritures).toHaveLength(3);
    // Écriture 60 : dépôt épargne « Achat moto »
    expect(rapport.ecritures[0].projetNom).toBe('Achat moto');
    // Écriture 61 : retrait épargne « Achat terrain »
    expect(rapport.ecritures[1].projetNom).toBe('Achat terrain');
    // Écriture 62 : cotisation sans épargne → projetNom null
    expect(rapport.ecritures[2].projetNom).toBeNull();
  });

  it('projetNom null pour une écriture sans transaction (cotisation au comptant)', async () => {
    const ecritures = [
      fabriqueEcriture({
        id: 70,
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 1000,
        transaction: null, // pas de transaction FedaPay
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');

    expect(rapport.ecritures[0].projetNom).toBeNull();
  });

  it('projetNom null pour une écriture avec transaction mais sans epargne (retrait cotisation)', async () => {
    const transaction80 = Object.assign(new Transaction(), {
      id: 80,
      epargne: null, // retrait de cotisation, pas d'épargne
    });
    const ecritures = [
      fabriqueEcriture({
        id: 80,
        type: TypeEcriture.RETRAIT,
        sens: SensEcriture.DEBIT,
        montant: 3000,
        transaction: transaction80,
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');

    expect(rapport.ecritures[0].projetNom).toBeNull();
  });

  it("totaux inchanges par l'ajout de projetNom (pas de double-comptage)", async () => {
    const transaction90 = Object.assign(new Transaction(), {
      id: 90,
      epargne: Object.assign(new Epargne(), { id: 1, nom: 'Projet test' }),
    });
    const ecritures = [
      fabriqueEcriture({
        id: 90,
        type: TypeEcriture.EPARGNE,
        sens: SensEcriture.CREDIT,
        montant: 5000,
        transaction: transaction90,
      }),
      fabriqueEcriture({
        id: 91,
        type: TypeEcriture.COTISATION,
        sens: SensEcriture.CREDIT,
        montant: 1000,
        transaction: null,
      }),
    ];
    ecritureRepoMock.createQueryBuilder.mockReturnValue(fabriqueQb(ecritures));
    const rapport = await service.rapport(1, '2026-11');

    // Les totaux doivent correspondre exactement aux montants des écritures.
    expect(rapport.totaux.epargneDepose).toBe(5000);
    expect(rapport.totaux.cotise).toBe(1000);
    expect(rapport.totaux.retire).toBe(0);
    expect(rapport.totaux.epargneRetire).toBe(0);
  });
});
