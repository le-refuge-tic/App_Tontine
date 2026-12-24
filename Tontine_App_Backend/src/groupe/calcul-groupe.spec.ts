import {
  calculerMaxMains,
  dateDuTour,
  estOrdreComplet,
  genererCodeInvitation,
  lireTailles,
  listerMains,
  melanger,
  normaliserCodeInvitation,
} from './calcul-groupe';
import { RythmeGroupe } from './entities/groupe.entity';

describe('Tontine de groupe : calculs', () => {
  it("code d'invitation : 8 caractères sans ambiguïté, saisie tolérante", () => {
    for (let i = 0; i < 200; i++) {
      expect(genererCodeInvitation()).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    }
    expect(normaliserCodeInvitation(' abcd-2345 ')).toBe('ABCD2345');
  });

  it('tailles lues dans le paramètre', () => {
    expect(lireTailles('2,5,10,15')).toEqual([2, 5, 10, 15]);
  });

  it.each([
    [2, 50, 1],
    [5, 50, 2],
    [10, 50, 5],
    [15, 50, 7],
    [10, 0, 1],
    [10, 100, 9],
  ])('%i mains, part %i %% : %i par personne', (mains, part, attendu) => {
    expect(calculerMaxMains(mains, part)).toBe(attendu);
  });

  it('dates : chaque semaine', () => {
    const date = (n: number) =>
      dateDuTour('2026-12-28', RythmeGroupe.SEMAINE, n);
    expect([1, 2, 3].map(date)).toEqual([
      '2026-12-28',
      '2027-01-04',
      '2027-01-11',
    ]);
  });

  it('dates : chaque mois, sans rester bloqué au 28 après février', () => {
    const date = (n: number) => dateDuTour('2026-12-31', RythmeGroupe.MOIS, n);
    expect([1, 2, 3, 4, 5].map(date)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
    expect(date(13)).toBe('2027-12-31');
  });

  it('tirage : mêmes mains, et chaque rang est possible', () => {
    const mains = listerMains([
      { membreId: 7, nombreMains: 2 },
      { membreId: 9, nombreMains: 1 },
    ]);
    expect(mains).toEqual([7, 7, 9]);
    const rangsDe9 = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const tirage = melanger(mains);
      expect(estOrdreComplet(tirage, mains)).toBe(true);
      rangsDe9.add(tirage.indexOf(9));
    }
    expect([...rangsDe9].sort()).toEqual([0, 1, 2]);
    expect(mains).toEqual([7, 7, 9]);
  });

  it('ordre complet : ni main oubliée, ni main en trop, ni inconnu', () => {
    expect(estOrdreComplet([9, 7, 7], [7, 7, 9])).toBe(true);
    for (const faux of [
      [7, 9],
      [7, 9, 9],
      [7, 7, 9, 9],
      [7, 7, 8],
    ]) {
      expect(estOrdreComplet(faux, [7, 7, 9])).toBe(false);
    }
  });
});
