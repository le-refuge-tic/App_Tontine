import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Corps de `PATCH /parametres-systeme/:cle`. La clé ne se modifie pas
 * (champ refusé par la validation globale). La valeur est contrôlée selon le
 * paramètre (voir `regles-parametres.ts`).
 */
export class UpdateParametreSystemeDto {
  @ApiPropertyOptional({
    example: '500',
    description:
      'Nouvelle valeur (texte). Entier pour un montant, pourcentage de 0 à 100 avec un point (ex. « 2.75 ») pour un taux.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  valeur?: string;

  @ApiPropertyOptional({ description: 'Nouvelle description.' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
