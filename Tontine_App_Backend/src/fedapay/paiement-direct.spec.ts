import { BadRequestException } from '@nestjs/common';
import { PAYS_TEST, paysServiceFaux } from '../pays/pays-service.faux';
import type { PaysService } from '../pays/pays.service';
import { preparerPaiementDirect } from './paiement-direct';

describe('preparerPaiementDirect', () => {
  const COMPTE = '2290197000000';
  const preparer = (
    choix: { moyenPaiementId?: number; telephonePaiement?: string },
    sandbox = false,
  ) =>
    preparerPaiementDirect(
      choix,
      PAYS_TEST,
      COMPTE,
      paysServiceFaux as PaysService,
      sandbox,
    );

  it('sans moyen : null (page FedaPay)', async () => {
    await expect(preparer({})).resolves.toBeNull();
  });

  it('numéro sans moyen : 400', async () => {
    await expect(
      preparer({ telephonePaiement: '0197000001' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('sans numéro : numéro du compte', async () => {
    const p = await preparer({ moyenPaiementId: 1 });
    expect(p?.telephone).toBe(COMPTE);
  });

  it.each(['0197000001', '+229 01 97 00 00 01'])(
    'numéro choisi « %s » : normalisé',
    async (telephonePaiement) => {
      const p = await preparer({ moyenPaiementId: 1, telephonePaiement });
      expect(p?.telephone).toBe('2290197000001');
    },
  );

  it('numéro de test FedaPay : accepté en sandbox, refusé en réel', async () => {
    const choix = { moyenPaiementId: 1, telephonePaiement: '64000001' };
    const p = await preparer(choix, true);
    expect(p?.telephone).toBe('22964000001');
    await expect(preparer(choix)).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each(['abcdefgh', '', '123'])(
    'numéro « %s » : refusé même en sandbox',
    async (telephonePaiement) => {
      await expect(
        preparer({ moyenPaiementId: 1, telephonePaiement }, true),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
