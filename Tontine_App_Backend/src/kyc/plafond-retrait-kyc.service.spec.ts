import { ForbiddenException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { ParametreSystemeService } from '../parametre-systeme/parametre-systeme.service';
import { StatutKyc } from './entities/dossier-kyc.entity';
import {
  CODE_KYC_REQUIS,
  PlafondRetraitKycService,
} from './plafond-retrait-kyc.service';

/** Faux manager : dernier dossier KYC du membre et total des retraits récents. */
function fauxManager(
  dossier: { id: number; statut: StatutKyc } | null,
  totalRetraits: number,
) {
  const requetesRetraits: Array<{ sql: string; params: unknown }> = [];
  const qbDossier = {
    where: () => qbDossier,
    orderBy: () => qbDossier,
    addOrderBy: () => qbDossier,
    getOne: () => Promise.resolve(dossier),
  };
  const qbRetraits = {
    select: () => qbRetraits,
    where: (sql: string, params: unknown) => {
      requetesRetraits.push({ sql, params });
      return qbRetraits;
    },
    andWhere: (sql: string, params: unknown) => {
      requetesRetraits.push({ sql, params });
      return qbRetraits;
    },
    getRawOne: () => Promise.resolve({ total: String(totalRetraits) }),
  };
  const manager = {
    getRepository: (entite: { name: string }) => ({
      createQueryBuilder: () =>
        entite.name === 'DossierKyc' ? qbDossier : qbRetraits,
    }),
  } as unknown as EntityManager;
  return { manager, requetesRetraits };
}

const parametres = {
  getNumber: jest.fn((cle: string) =>
    Promise.resolve(
      cle === 'plafond_retrait_sans_kyc'
        ? 100_000
        : cle === 'duree_plafond_retrait_sans_kyc_jours'
          ? 30
          : NaN,
    ),
  ),
} as unknown as ParametreSystemeService;

describe('PlafondRetraitKycService', () => {
  const service = new PlafondRetraitKycService(parametres);

  it('sans KYC : un petit retrait passe', async () => {
    const { manager } = fauxManager(null, 0);
    await expect(service.verifier(manager, 1, 50_000)).resolves.toBeUndefined();
  });

  it('sans KYC : le plafond exact passe, un franc de plus est refusé', async () => {
    const { manager } = fauxManager(null, 60_000);
    await expect(service.verifier(manager, 1, 40_000)).resolves.toBeUndefined();
    await expect(service.verifier(manager, 1, 40_001)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('cumul : plusieurs retraits de 100 000 ne contournent pas le plafond', async () => {
    const { manager } = fauxManager(null, 100_000);
    await expect(service.verifier(manager, 1, 100_000)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('refus : code KYC_REQUIS, statut du KYC et chiffres pour l’application', async () => {
    const { manager } = fauxManager(
      { id: 3, statut: StatutKyc.EN_ATTENTE },
      70_000,
    );
    const erreur = await service
      .verifier(manager, 1, 50_000)
      .catch((e: ForbiddenException) => e);
    expect(erreur).toBeInstanceOf(ForbiddenException);
    expect((erreur as ForbiddenException).getResponse()).toEqual(
      expect.objectContaining({
        code: CODE_KYC_REQUIS,
        statutKyc: StatutKyc.EN_ATTENTE,
        plafond: 100_000,
        dureeJours: 30,
        dejaRetire: 70_000,
        resteSansKyc: 30_000,
        message: expect.stringContaining('pas encore vérifié') as unknown,
      }),
    );
  });

  it('message selon le statut : pas fait, refusé', async () => {
    const pasFait = await service
      .verifier(fauxManager(null, 0).manager, 1, 200_000)
      .catch((e: ForbiddenException) => e.getResponse() as { message: string });
    expect(pasFait.message).toContain('pas encore fait');
    const refuse = await service
      .verifier(
        fauxManager({ id: 3, statut: StatutKyc.REFUSE }, 0).manager,
        1,
        200_000,
      )
      .catch((e: ForbiddenException) => e.getResponse() as { message: string });
    expect(refuse.message).toContain('refusé');
  });

  it('KYC vérifié : aucun plafond', async () => {
    const { manager } = fauxManager(
      { id: 3, statut: StatutKyc.VERIFIE },
      900_000,
    );
    await expect(
      service.verifier(manager, 1, 5_000_000),
    ).resolves.toBeUndefined();
    expect((await service.situation(manager, 1)).sansPlafond).toBe(true);
  });

  it('compte les retraits en attente et réussis, sur la durée du paramètre', async () => {
    const { manager, requetesRetraits } = fauxManager(null, 0);
    await service.situation(manager, 1);
    const sql = requetesRetraits.map((r) => r.sql).join(' ');
    expect(sql).toContain('tx.statut IN');
    expect(sql).toContain('make_interval(days => :jours)');
    expect(requetesRetraits).toContainEqual(
      expect.objectContaining({
        params: { statuts: ['en_attente', 'reussi'] },
      }),
    );
    expect(requetesRetraits).toContainEqual(
      expect.objectContaining({ params: { jours: 30 } }),
    );
  });

  it('reste sans KYC jamais négatif', async () => {
    const { manager } = fauxManager(null, 150_000);
    expect((await service.situation(manager, 1)).resteSansKyc).toBe(0);
  });
});
