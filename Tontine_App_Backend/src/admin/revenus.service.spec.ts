import { completerMois } from './revenus.service';

describe('completerMois', () => {
  it('ajoute les mois sans gain, changement d’année compris', () => {
    expect(
      completerMois([
        { mois: '2026-11', total: 500 },
        { mois: '2027-02', total: 1000 },
      ]),
    ).toEqual([
      { mois: '2026-11', total: 500 },
      { mois: '2026-12', total: 0 },
      { mois: '2027-01', total: 0 },
      { mois: '2027-02', total: 1000 },
    ]);
  });

  it('un seul mois, ou aucun', () => {
    expect(completerMois([{ mois: '2026-12', total: 1 }])).toHaveLength(1);
    expect(completerMois([])).toEqual([]);
  });
});
