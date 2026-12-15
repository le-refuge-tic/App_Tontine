import { PickType } from '@nestjs/swagger';
import { DefinirCodeRetraitDto } from './definir-code-retrait.dto';

/** Corps de la requête POST /auth/verifier-password. */
export class VerifierPasswordDto extends PickType(DefinirCodeRetraitDto, [
  'password',
] as const) {}
