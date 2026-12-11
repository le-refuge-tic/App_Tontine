import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

/** Corps de la requête POST /auth/connexion. */
export class ConnexionDto {
  @ApiProperty({
    example: '0197000000',
    description:
      'Numéro local (ex. Bénin : 0197000000) ou avec indicatif (2290197000000). La longueur dépend du pays.',
  })
  @IsString()
  phone!: string;

  @ApiProperty()
  @IsString()
  password!: string;
  @ApiPropertyOptional({
    example: 'BJ',
    description:
      "Code ISO du pays (voir GET /pays). Facultatif : « BJ » par défaut, pour les anciennes versions de l'application.",
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  codePays?: string;
}
