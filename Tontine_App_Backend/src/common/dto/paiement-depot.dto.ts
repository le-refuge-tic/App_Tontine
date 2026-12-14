import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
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
}
