import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

/**
 * Versions des textes légaux que le membre a lues et acceptées (voir
 * `GET /documents-legaux`). Le serveur refuse si ce ne sont pas les versions
 * en cours.
 */
export class VersionsAccepteesDto {
  @ApiProperty({
    example: '1',
    description: 'Version des CGU acceptée (GET /documents-legaux).',
  })
  @IsString()
  @MaxLength(20)
  versionCgu!: string;

  @ApiProperty({
    example: '1',
    description:
      'Version de la politique de confidentialité acceptée (GET /documents-legaux).',
  })
  @IsString()
  @MaxLength(20)
  versionConfidentialite!: string;
}
