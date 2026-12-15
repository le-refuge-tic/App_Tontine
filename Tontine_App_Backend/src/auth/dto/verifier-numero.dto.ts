import { PickType } from '@nestjs/swagger';
import { InscriptionDto } from './inscription.dto';

/** Corps de la requête POST /auth/verifier-numero (mêmes règles qu'à l'inscription). */
export class VerifierNumeroDto extends PickType(InscriptionDto, [
  'phone',
  'codePays',
] as const) {}
