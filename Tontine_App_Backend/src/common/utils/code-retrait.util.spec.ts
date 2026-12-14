import { BadRequestException } from '@nestjs/common';
import { estCodeTropSimple, refuserCodeTropSimple } from './code-retrait.util';

describe('code de retrait', () => {
  it.each(['0000', '1111', '999999', '1234', '4321', '7890', '0123', '987654'])(
    'juge %s trop simple',
    (code) => {
      expect(estCodeTropSimple(code)).toBe(true);
      expect(() => refuserCodeTropSimple(code)).toThrow(BadRequestException);
    },
  );

  it.each(['7391', '1112', '1235', '2580', '135790'])('accepte %s', (code) => {
    expect(estCodeTropSimple(code)).toBe(false);
    expect(() => refuserCodeTropSimple(code)).not.toThrow();
  });
});
