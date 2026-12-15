import { BadRequestException } from '@nestjs/common';
import {
  estCodeTropSimple,
  FORMAT_CODE_RETRAIT,
  refuserCodeTropSimple,
} from './code-retrait.util';

describe('code de retrait', () => {
  it.each(['00000', '11111', '12345', '54321', '67890', '01234', '98765'])(
    'juge %s trop simple',
    (code) => {
      expect(estCodeTropSimple(code)).toBe(true);
      expect(() => refuserCodeTropSimple(code)).toThrow(BadRequestException);
    },
  );

  it.each(['73914', '11112', '12346', '25802'])('accepte %s', (code) => {
    expect(FORMAT_CODE_RETRAIT.test(code)).toBe(true);
    expect(estCodeTropSimple(code)).toBe(false);
    expect(() => refuserCodeTropSimple(code)).not.toThrow();
  });

  it.each(['7391', '739142', '7391a', ''])(
    'refuse le format « %s »',
    (code) => {
      expect(FORMAT_CODE_RETRAIT.test(code)).toBe(false);
    },
  );
});
