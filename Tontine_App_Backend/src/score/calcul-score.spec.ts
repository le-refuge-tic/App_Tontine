import {
  calculerScore,
  niveauDuScore,
  type DonneesScore,
  type ParametresScore,
} from './calcul-score';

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
    moisAnciennete: 12,
    objectifAtteint: true,
    ...surcharges,
  };
}

function points(r: ReturnType<typeof calculerScore>, cle: string): number {
  return r.criteres.find((c) => c.cle === cle)!.points;
}

describe('calculerScore', () => {
  it('membre parfait : 100, très fiable', () => {
    const r = calculerScore(donnees(), PARAMETRES);
    expect(r.score).toBe(100);
    expect(r.niveau).toBe('tres_fiable');
    expect(r.criteres.map((c) => c.cle)).toEqual([
      'regularite',
      'cycles_boucles',
      'retraits',
      'anciennete',
      'projets',
    ]);
  });

  it('sans cycle terminé : en construction, sans chiffre', () => {
    const r = calculerScore(donnees({ cyclesTermines: [] }), PARAMETRES);
    expect(r.score).toBeNull();
    expect(r.niveau).toBe('en_construction');
  });

  it('membre suspendu ou clôturé : indisponible', () => {
    const r = calculerScore(donnees({ estActif: false }), PARAMETRES);
    expect(r.score).toBeNull();
    expect(r.niveau).toBe('indisponible');
  });

  it('régularité pondérée par les coefficients, cycles bouclés en proportion', () => {
    const r = calculerScore(
      donnees({
        cyclesTermines: [
          BOUCLE,
          { joursDus: 31, joursPayes: 0, boucle: false },
        ],
        moisAnciennete: 0,
        objectifAtteint: false,
      }),
      PARAMETRES,
    );
    // 31/62 de 50 = 25 ; 1/2 de 20 = 10 ; retraits 15 ; ancienneté 0 ; projets 0.
    expect(points(r, 'regularite')).toBe(25);
    expect(points(r, 'cycles_boucles')).toBe(10);
    expect(r.score).toBe(50);
    expect(r.niveau).toBe('correct');
  });

  it('chaque retrait pénalisé retire des points, sans descendre sous 0', () => {
    expect(
      points(
        calculerScore(donnees({ retraitsPenalises: 2 }), PARAMETRES),
        'retraits',
      ),
    ).toBe(5);
    expect(
      points(
        calculerScore(donnees({ retraitsPenalises: 9 }), PARAMETRES),
        'retraits',
      ),
    ).toBe(0);
  });

  it('ancienneté : 1 point par mois, plafonnée au poids', () => {
    expect(
      points(
        calculerScore(donnees({ moisAnciennete: 3 }), PARAMETRES),
        'anciennete',
      ),
    ).toBe(3);
    expect(
      points(
        calculerScore(donnees({ moisAnciennete: 40 }), PARAMETRES),
        'anciennete',
      ),
    ).toBe(10);
  });

  it('poids dont la somme n’est pas 100 : total ramené sur 100', () => {
    const r = calculerScore(donnees(), {
      ...PARAMETRES,
      poids: {
        regularite: 30,
        cycles_boucles: 10,
        retraits: 5,
        anciennete: 3,
        projets: 2,
      },
    });
    expect(r.score).toBe(100);
  });
});

describe('niveauDuScore', () => {
  it('applique les seuils', () => {
    const s = PARAMETRES.seuils;
    expect(niveauDuScore(39, s)).toBe('a_construire');
    expect(niveauDuScore(40, s)).toBe('correct');
    expect(niveauDuScore(70, s)).toBe('fiable');
    expect(niveauDuScore(85, s)).toBe('tres_fiable');
  });
});
