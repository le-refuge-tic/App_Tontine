import { BadRequestException } from '@nestjs/common';

/** Format d'un code de retrait : 4 à 6 chiffres. */
export const FORMAT_CODE_RETRAIT = /^\d{4,6}$/;

const SUITE_CROISSANTE = '01234567890';
const SUITE_DECROISSANTE = '09876543210';

/**
 * Vrai pour les codes qu'on devine en premier : un seul chiffre répété (1111)
 * ou une suite (1234, 4321, 7890). La même règle existe dans l'application
 * (`utils/codeRetrait.ts`) pour prévenir le membre dès la saisie.
 */
export function estCodeTropSimple(code: string): boolean {
  return (
    /^(\d)\1+$/.test(code) ||
    SUITE_CROISSANTE.includes(code) ||
    SUITE_DECROISSANTE.includes(code)
  );
}

/** Refuse (400) un code de retrait trop facile à deviner. */
export function refuserCodeTropSimple(code: string): void {
  if (estCodeTropSimple(code)) {
    throw new BadRequestException(
      'Ce code de retrait est trop facile à deviner. Évitez les chiffres répétés (1111) et les suites (1234).',
    );
  }
}
