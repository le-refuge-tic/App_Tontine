import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FORMAT_CODE_RETRAIT } from '../../common/utils/code-retrait.util';
import { VersionsAccepteesDto } from '../../documents-legaux/dto/versions-acceptees.dto';

/**
 * Corps de la requête POST /auth/inscription.
 * Le rôle et le statut ne sont jamais acceptés en entrée : ils sont fixés
 * par le serveur (role = membre, statut = actif).
 * `versionCgu` et `versionConfidentialite` (hérités) sont obligatoires :
 * s'inscrire = accepter les textes légaux en vigueur (GET /documents-legaux).
 */
export class InscriptionDto extends VersionsAccepteesDto {
  @ApiProperty({
    example: 'Alice Dupont',
    description: 'Nom complet du membre.',
  })
  @IsString()
  @MaxLength(100)
  nom!: string;

  @ApiProperty({
    example: '0197000000',
    description:
      'Numéro local (ex. Bénin : 0197000000) ou avec indicatif (2290197000000). La longueur dépend du pays.',
  })
  @IsString()
  @Matches(/^[\d\s+-]{8,20}$/, {
    message: 'Le numéro de téléphone doit contenir entre 8 et 15 chiffres.',
  })
  phone!: string;

  @ApiProperty({
    description:
      'Mot de passe (min 8 caractères, au moins une lettre et un chiffre).',
  })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-zA-Z])(?=.*\d).+$/, {
    message: 'Le mot de passe doit contenir au moins une lettre et un chiffre.',
  })
  password!: string;

  @ApiProperty({
    example: '7391',
    description:
      'Code demandé à chaque retrait (4 à 6 chiffres). Les codes trop simples (1111, 1234) sont refusés.',
  })
  @IsString()
  @Matches(FORMAT_CODE_RETRAIT, {
    message: 'Le code de retrait doit comporter 4 à 6 chiffres.',
  })
  codeRetrait!: string;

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
