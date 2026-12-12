import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AvecUrlRetourDto } from '../dto/url-retour.dto';
import {
  construireUrlCallback,
  echapperHtml,
  estUrlRetourAppValide,
  LONGUEUR_MAX_URL_RETOUR,
} from './retour-paiement.util';
import { pageRetourPaiement } from '../../paiement-retour/paiement-retour.controller';

describe('estUrlRetourAppValide', () => {
  it.each([
    'tontinemobile://paiement-retour',
    'exp://abcd-pedro.exp.direct/--/paiement-retour',
    'exp://192.168.1.20:8081/--/paiement-retour',
    'exps://abcd.exp.direct/--/paiement-retour',
    'TONTINEMOBILE://paiement-retour',
  ])('accepte %s', (url) => {
    expect(estUrlRetourAppValide(url)).toBe(true);
  });

  it.each([
    'https://faux-site.com',
    'http://faux-site.com',
    'javascript:alert(1)',
    'data:text/html,<b>x</b>',
    'intent://x#Intent;end',
    'tontinemobile://paiement retour',
    'tontinemobile://paiement-retour\n',
    'pas une adresse',
    '',
  ])('refuse %j', (url) => {
    expect(estUrlRetourAppValide(url)).toBe(false);
  });

  it('refuse ce qui n’est pas un texte, et une adresse trop longue', () => {
    expect(estUrlRetourAppValide(undefined)).toBe(false);
    expect(estUrlRetourAppValide(null)).toBe(false);
    expect(estUrlRetourAppValide(['tontinemobile://x'])).toBe(false);
    const longue = `tontinemobile://${'a'.repeat(LONGUEUR_MAX_URL_RETOUR)}`;
    expect(estUrlRetourAppValide(longue)).toBe(false);
  });
});

describe('construireUrlCallback', () => {
  const base = 'https://api.exemple.com';

  it('sans adresse de retour : page simple', () => {
    expect(construireUrlCallback(base)).toBe(
      'https://api.exemple.com/api/v1/paiement/retour',
    );
    expect(construireUrlCallback(base, null)).toBe(
      'https://api.exemple.com/api/v1/paiement/retour',
    );
  });

  it('avec une adresse valide : ajoutée encodée dans `app`', () => {
    const url = construireUrlCallback(
      base,
      'exp://abcd.exp.direct/--/paiement-retour',
    );
    expect(url).toBe(
      'https://api.exemple.com/api/v1/paiement/retour?app=exp%3A%2F%2Fabcd.exp.direct%2F--%2Fpaiement-retour',
    );
    expect(new URL(url).searchParams.get('app')).toBe(
      'exp://abcd.exp.direct/--/paiement-retour',
    );
  });

  it('avec une adresse refusée : page simple', () => {
    expect(construireUrlCallback(base, 'https://faux-site.com')).toBe(
      'https://api.exemple.com/api/v1/paiement/retour',
    );
  });
});

describe('echapperHtml', () => {
  it('échappe les caractères spéciaux', () => {
    expect(echapperHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });
});

describe('pageRetourPaiement', () => {
  it('sans `app` : message simple, aucun script', () => {
    const html = pageRetourPaiement(undefined);
    expect(html).toContain('Vous pouvez fermer cette page');
    expect(html).not.toContain('<script>');
  });

  it('avec une adresse refusée : message simple, adresse absente', () => {
    const html = pageRetourPaiement('https://faux-site.com');
    expect(html).toContain('Vous pouvez fermer cette page');
    expect(html).not.toContain('faux-site');
    expect(html).not.toContain('<script>');
  });

  it('avec une adresse valide : redirection + bouton de secours', () => {
    const html = pageRetourPaiement('tontinemobile://paiement-retour');
    expect(html).toContain('href="tontinemobile://paiement-retour"');
    expect(html).toContain("Revenir dans l'application");
    expect(html).toContain('window.location.replace');
  });

  it('échappe une adresse valide contenant des caractères HTML', () => {
    const html = pageRetourPaiement('exp://x/--/a?b="><script>');
    expect(html).not.toContain('"><script>');
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
  });

  it('ignore un paramètre `app` répété (tableau)', () => {
    const html = pageRetourPaiement(['tontinemobile://a', 'exp://b']);
    expect(html).toContain('Vous pouvez fermer cette page');
  });
});

describe('AvecUrlRetourDto', () => {
  it('accepte un champ absent ou un texte court', () => {
    expect(validateSync(plainToInstance(AvecUrlRetourDto, {}))).toHaveLength(0);
    expect(
      validateSync(
        plainToInstance(AvecUrlRetourDto, {
          urlRetour: 'tontinemobile://paiement-retour',
        }),
      ),
    ).toHaveLength(0);
  });

  it('refuse un nombre ou un texte trop long', () => {
    expect(
      validateSync(plainToInstance(AvecUrlRetourDto, { urlRetour: 12 })),
    ).not.toHaveLength(0);
    expect(
      validateSync(
        plainToInstance(AvecUrlRetourDto, {
          urlRetour: 'x'.repeat(LONGUEUR_MAX_URL_RETOUR + 1),
        }),
      ),
    ).not.toHaveLength(0);
  });
});
