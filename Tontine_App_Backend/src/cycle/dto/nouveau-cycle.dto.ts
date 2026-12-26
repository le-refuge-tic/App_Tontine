import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';
import { FORMAT_DATE_ISO } from '../../souscription/dto/creer-souscription.dto';

/** Corps de `POST /cycles/nouveau` : le membre lance son cycle suivant. */
export class NouveauCycleDto {
  @ApiProperty({
    example: '2027-01-15',
    description:
      "Jour de départ (AAAA-MM-JJ) : au plus tôt le lendemain de la fin du cycle en cours (aujourd'hui s'il n'y en a pas), au plus tard 30 jours après aujourd'hui, ou 10 jours après la fin du cycle en cours si c'est plus loin.",
  })
  @Matches(FORMAT_DATE_ISO, {
    message: 'dateDebut doit être au format AAAA-MM-JJ.',
  })
  dateDebut!: string;

  @ApiPropertyOptional({
    example: 1000,
    description:
      'Nouvelle mise pour ce cycle (≥ `mise_minimale`). Absente = mise actuelle.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  miseBase?: number;
}
