/**
 * Tests de la seule voie d'écriture du grand livre : EcritureComptable.enregistrer.
 */
import type { EntityManager } from 'typeorm';
import { EcritureComptable } from './ecriture-comptable.entity';
import { SensEcriture, TypeEcriture } from '../../common/enums';

function fabriqueManager() {
  const sauvegardes: unknown[] = [];
  const repo = {
    create: jest.fn((d: Partial<EcritureComptable>) => ({ ...d })),
    save: jest.fn((e: Partial<EcritureComptable>) => {
      sauvegardes.push(e);
      return Promise.resolve({ ...e, id: 1 });
    }),
  };
  const manager = {
    getRepository: jest.fn(() => repo),
  } as unknown as EntityManager;
  return { manager, repo, sauvegardes };
}

const base = {
  type: TypeEcriture.COTISATION,
  montant: 500,
  sens: SensEcriture.CREDIT,
  description: 'Cotisation',
  membre: { id: 7 },
};

describe('EcritureComptable.enregistrer', () => {
  it('crée une nouvelle écriture dans le manager fourni (liens absents = null)', async () => {
    const { manager, sauvegardes } = fabriqueManager();
    const e = await EcritureComptable.enregistrer(manager, base);
    expect(e.id).toBe(1);
    expect(sauvegardes[0]).toEqual({
      ...base,
      transaction: null,
      cycle: null,
      pret: null,
      remboursement: null,
    });
  });

  it.each([0, -500, 12.5, Number.NaN])(
    'refuse un montant %p',
    async (montant) => {
      const { manager, repo } = fabriqueManager();
      await expect(
        EcritureComptable.enregistrer(manager, { ...base, montant }),
      ).rejects.toThrow('Grand livre : montant invalide');
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it('refuse une écriture liée à la fois à un cycle et à un prêt', async () => {
    const { manager, repo } = fabriqueManager();
    await expect(
      EcritureComptable.enregistrer(manager, {
        ...base,
        cycle: { id: 1 },
        pret: { id: 2 },
      }),
    ).rejects.toThrow('à la fois un cycle et un prêt');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('sans date : laisse la base dater l’écriture (aucune date transmise)', async () => {
    const { manager, sauvegardes } = fabriqueManager();
    await EcritureComptable.enregistrer(manager, base);
    expect(sauvegardes[0]).not.toHaveProperty('date');
  });

  it('accepte une date passée (seeds de développement)', async () => {
    const { manager, sauvegardes } = fabriqueManager();
    const date = new Date('2026-11-15T10:00:00Z');
    await EcritureComptable.enregistrer(manager, { ...base, date });
    expect(sauvegardes[0]).toMatchObject({ date });
  });

  it('refuse une date dans le futur', async () => {
    const { manager, repo } = fabriqueManager();
    await expect(
      EcritureComptable.enregistrer(manager, {
        ...base,
        date: new Date(Date.now() + 60 * 60 * 1000),
      }),
    ).rejects.toThrow('date dans le futur');
    expect(repo.save).not.toHaveBeenCalled();
  });
});
