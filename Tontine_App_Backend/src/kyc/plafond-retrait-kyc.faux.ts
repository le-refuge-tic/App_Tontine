import type { Provider } from '@nestjs/common';
import { PlafondRetraitKycService } from './plafond-retrait-kyc.service';

/**
 * Faux plafond sans KYC pour les tests des retraits : laisse tout passer.
 * Le vrai plafond est testé dans `plafond-retrait-kyc.service.spec.ts` et
 * dans les tests d'intégrité.
 */
export const plafondKycFaux = {
  verifier: jest.fn().mockResolvedValue(undefined),
  situation: jest.fn(),
} as unknown as PlafondRetraitKycService;

export const fournisseurPlafondKycFaux: Provider = {
  provide: PlafondRetraitKycService,
  useValue: plafondKycFaux,
};
