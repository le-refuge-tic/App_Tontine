import { enCsv, masquerTelephone } from './csv.util';

describe('enCsv', () => {
  const ligne = (...valeurs: (string | number | null)[]) =>
    enCsv(['T'], [valeurs]).split('\r\n')[1];

  it('point-virgule, marque UTF-8, retour à la ligne Windows', () => {
    expect(enCsv(['Nom', 'Solde'], [['Élodie', 1500]])).toBe(
      '\uFEFFNom;Solde\r\nÉlodie;1500\r\n',
    );
  });

  it('protège les séparateurs, guillemets et retours à la ligne', () => {
    expect(ligne('a;b', 'dit "oui"', null)).toBe('"a;b";"dit ""oui""";');
    expect(enCsv(['T'], [['a\nb']])).toContain('"a\nb"');
  });

  it.each(['=1+1', '+229', '-5', '@SOMME(A1)', '\t=1', ' =1'])(
    'neutralise la formule %j',
    (texte) => {
      expect(ligne(texte)).toBe(`'${texte}`);
    },
  );

  it('laisse un nombre négatif tel quel', () => {
    expect(ligne(-5)).toBe('-5');
  });
});

it('masquerTelephone : 4 derniers chiffres seulement', () => {
  expect(masquerTelephone('2290197001234')).toBe('****1234');
});
