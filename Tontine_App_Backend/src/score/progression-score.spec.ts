import {
  calculerScore,
  type DonneesScore,
  type ParametresScore,
} from './calcul-score';
import { calculerProgression, calculerSerie } from './progression-score';

const PARAMETRES: ParametresScore = {
  poids: {
    regularite: 50,
    cycles_boucles: 20,
    retraits: 15,
    anciennete: 10,
    projets: 5,
  },
  pointsParRetraitPenalise: 5,
  seuils: { correct: 40, fiable: 70, tresFiable: 85 },
};

const BOUCLE = { joursDus: 31, joursPayes: 31, boucle: true };

function donnees(surcharges: Partial<DonneesScore> = {}): DonneesScore {
  return {
    estActif: true,
    cyclesTermines: [BOUCLE],
    retraitsPenalises: 0,
    moisAnciennete: 1,
    objectifAtteint: false,
    ...surcharges,
  };
}

describe('calculerSerie', () => {
  const paye = (date: string) => ({ date, paye: true });
  const manque = (date: string) => ({ date, paye: false });

  it('compte les jours payés jusqu’à aujourd’hui, même sur deux mois', () => {
    const jours = ['2026-11-30', '2026-12-01', '2026-12-02'].map(paye);
    expect(calculerSerie(jours, '2026-12-02')).toBe(3);
  });

  it('aujourd’hui pas encore payé ne casse pas la série', () => {
    const jours = [paye('2026-12-01'), paye('2026-12-02')];
    expect(calculerSerie([...jours, manque('2026-12-03')], '2026-12-03')).toBe(
      2,
    );
  });

  it('un jour manqué ou une date sans cycle arrête la série', () => {
    expect(
      calculerSerie(
        [paye('2026-12-01'), manque('2026-12-02'), paye('2026-12-03')],
        '2026-12-03',
      ),
    ).toBe(1);
    expect(
      calculerSerie([paye('2026-12-01'), paye('2026-12-03')], '2026-12-03'),
    ).toBe(1);
  });

  it('les jours payés en avance ne comptent pas encore', () => {
    expect(
      calculerSerie([paye('2026-12-03'), paye('2026-12-04')], '2026-12-03'),
    ).toBe(1);
  });

  it('aucun jour : 0', () => {
    expect(calculerSerie([], '2026-12-03')).toBe(0);
  });
});

describe('calculerProgression', () => {
  it('ne change ni le score ni le niveau calculés', () => {
    const d = donnees({
      cyclesTermines: [{ joursDus: 31, joursPayes: 20, boucle: false }],
      retraitsPenalises: 1,
    });
    const attendu = calculerScore(d, PARAMETRES);
    const r = calculerProgression(d, PARAMETRES, 4, 'a_payer');
    expect(r.score).toBe(attendu.score);
    expect(r.niveau).toBe(attendu.niveau);
    expect(r.criteres).toMatchObject(attendu.criteres);
    expect(r.serieJours).toBe(4);
  });

  it('nouveau membre : pas de score, mais un score possible', () => {
    const r = calculerProgression(
      donnees({ cyclesTermines: [], moisAnciennete: 0 }),
      PARAMETRES,
      0,
      'a_payer',
    );
    expect(r).toMatchObject({
      score: null,
      niveau: 'en_construction',
      prochainNiveau: null,
      scorePossible: 85,
    });
  });

  it('points manquants jusqu’au niveau suivant', () => {
    // 25 (régularité) + 0 + 15 + 1 = 41
    const r = calculerProgression(
      donnees({
        cyclesTermines: [{ joursDus: 30, joursPayes: 15, boucle: false }],
      }),
      PARAMETRES,
      0,
      'a_payer',
    );
    expect(r.score).toBe(41);
    expect(r.prochainNiveau).toEqual({ niveau: 'fiable', pointsManquants: 29 });
  });

  it('niveau le plus haut : plus de niveau suivant', () => {
    const r = calculerProgression(donnees(), PARAMETRES, 31, 'boucle');
    expect(r.niveau).toBe('tres_fiable');
    expect(r.prochainNiveau).toBeNull();
  });

  it('points à gagner ramenés sur 100 si les poids ne font pas 100', () => {
    const parametres = {
      ...PARAMETRES,
      poids: { ...PARAMETRES.poids, regularite: 150 }, // somme : 200
    };
    const r = calculerProgression(donnees(), parametres, 0, 'aucun');
    // Projets : 5 points sur 200 = 2,5 sur 100.
    expect(r.criteres.find((c) => c.cle === 'projets')?.aGagner).toBe(2.5);
    expect(r.criteres.find((c) => c.cle === 'regularite')?.aGagner).toBe(0);
  });

  it('compte suspendu : aucun score possible', () => {
    const r = calculerProgression(
      donnees({ estActif: false }),
      PARAMETRES,
      0,
      'aucun',
    );
    expect(r).toMatchObject({ niveau: 'indisponible', scorePossible: null });
  });
});
