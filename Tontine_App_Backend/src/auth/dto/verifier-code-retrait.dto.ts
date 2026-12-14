import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { FORMAT_CODE_RETRAIT } from '../../common/utils/code-retrait.util';

/** Corps de la requête POST /auth/code-retrait/verifier. */
export class VerifierCodeRetraitDto {
  @ApiProperty({
    example: '7391',
    description: 'Code de retrait à vérifier (4 à 6 chiffres).',
  })
  @IsString()
  @Matches(FORMAT_CODE_RETRAIT, {
    message: 'Le code de retrait doit comporter 4 à 6 chiffres.',
  })
  codeRetrait!: string;
}
