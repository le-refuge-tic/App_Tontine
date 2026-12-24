import { BadRequestException } from '@nestjs/common';
import {
  REGLES_PARAMETRES,
  normaliserValeurParametre,
} from './regles-parametres';
import { PARAMETRES_INDISPENSABLES } from './parametres-indispensables';

describe('normaliserValeurParametre', () => {
  it('chaque paramètre indispensable a une règle', () => {
    for (const cle of PARAMETRES_INDISPENSABLES) {
      expect(REGLES_PARAMETRES[cle]).toBeDefined();
    }
  });

  describe('entier (mise_minimale)', () => {
    it('accepte un entier et le normalise', () => {
      expect(normaliserValeurParametre('mise_minimale', '500')).toBe('500');
      expect(normaliserValeurParametre('mise_minimale', ' 0750 ')).toBe('750');
    });

    it.each(['abc', '-5', '0', '500 F', '2.5', '', '99999999999'])(
      'refuse « %s »',
      (valeur) => {
        expect(() =>
          normaliserValeurParametre('mise_minimale', valeur),
        ).toThrow(BadRequestException);
      },
    );
  });

  describe('pourcentage (penalite_retrait_cotisation)', () => {
    it('accepte 0 à 100 avec deux décimales au plus', () => {
      expect(
        normaliserValeurParametre('penalite_retrait_cotisation', '5'),
      ).toBe('5');
      expect(
        normaliserValeurParametre('retenue_epargne_echeance', '2.75'),
      ).toBe('2.75');
      expect(normaliserValeurParametre('retenue_retrait_cotisation', '0')).toBe(
        '0',
      );
      expect(
        normaliserValeurParametre('penalite_retrait_cotisation', '5.50'),
      ).toBe('5.5');
    });

    it('refuse la virgule avec un message clair', () => {
      expect(() =>
        normaliserValeurParametre('retenue_epargne_echeance', '2,75'),
      ).toThrow(/point/);
    });

    it.each(['101', '-1', '2.755', 'cinq', ''])('refuse « %s »', (valeur) => {
      expect(() =>
        normaliserValeurParametre('penalite_retrait_cotisation', valeur),
      ).toThrow(BadRequestException);
    });
  });

  describe('liste_entiers (groupe_tailles)', () => {
    it('trie, enlève les espaces et les doublons', () => {
      expect(normaliserValeurParametre('groupe_tailles', '10, 2,5,2')).toBe(
        '2,5,10',
      );
    });

    it.each(['', '1,5', '5,', '5;10', '51', '2.5'])(
      'refuse « %s »',
      (valeur) => {
        expect(() =>
          normaliserValeurParametre('groupe_tailles', valeur),
        ).toThrow(BadRequestException);
      },
    );
  });

  it('paramètre sans règle : texte non vide', () => {
    expect(normaliserValeurParametre('nouveau_texte', ' bonjour ')).toBe(
      'bonjour',
    );
    expect(() => normaliserValeurParametre('nouveau_texte', '   ')).toThrow(
      BadRequestException,
    );
  });
});
