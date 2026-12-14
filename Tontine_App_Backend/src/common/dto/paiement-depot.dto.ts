import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from 'class-validator';
import { AvecUrlRetourDto } from './url-retour.dto';

/**
 * Champs communs aux demandes de dépôt.
 *
 * - Avec `moyenPaiementId` : paiement direct. Le membre reçoit une demande
 *   Mobile Money sur son téléphone, sans page FedaPay (`urlPaiement` null).
 * - Sans `moyenPaiementId` : page de paiement FedaPay, comme avant.
 */
export class AvecPaiementDto extends AvecUrlRetourDto {
  @ApiPropertyOptional({
    example: 1,
    description:
      'Moyen de paiement (id de GET /pays, avec `collecte` à true). Présent = demande envoyée directement sur le téléphone, sans page FedaPay.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  moyenPaiementId?: number;

  @ApiPropertyOptional({
    example: '64000001',
    description:
      'Numéro Mobile Money qui paie. Absent = numéro du compte. En sandbox : 64000001 ou 66000001 réussissent, les autres échouent.',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telephonePaiement?: string;

  @ApiPropertyOptional({
    example: 'm5x2k9-8f3a1c',
    description:
      'Clé unique de cette demande, choisie par l’application. Renvoyer la même demande avec la même clé redonne le même dépôt au lieu d’en créer un deuxième.',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @Length(8, 64)
  cleIdempotence?: string;
}
