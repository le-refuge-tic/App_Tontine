import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Matches, Min } from 'class-validator';
import { Regularite } from '../../common/enums';

/** Format d'une date sans heure (AAAA-MM-JJ). */
export const FORMAT_DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Corps de `POST /souscriptions` (membre connecté) : mise, régularité et jour
 * de départ du premier cycle (choisi par le membre, décision du 14/12/2026).
 */
export class CreerSouscriptionDto {
  @ApiProperty({
    example: 500,
    description:
      'Mise de base (devise du pays), tout entier supérieur ou égal à `mise_minimale` (voir GET /souscriptions/regles).',
  })
  @IsInt()
  @Min(1)
  miseBase!: number;

  @ApiProperty({
    enum: Regularite,
    example: Regularite.JOUR,
    description: 'Régularité de cotisation.',
  })
  @IsEnum(Regularite)
  regularite!: Regularite;

  @ApiPropertyOptional({
    example: '2026-12-15',
    description:
      "Jour de départ du premier cycle (AAAA-MM-JJ), d'aujourd'hui à 30 jours plus tard. Absent = aujourd'hui.",
  })
  @IsOptional()
  @Matches(FORMAT_DATE_ISO, {
    message: 'dateDebut doit être au format AAAA-MM-JJ.',
  })
  dateDebut?: string;
}
