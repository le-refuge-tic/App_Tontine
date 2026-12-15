import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional } from 'class-validator';
import { AvecPaiementDto } from '../../common/dto/paiement-depot.dto';

/**
 * DTO pour créer un dépôt. Sans `jourIds`, le service prend le jour de
 * cotisation du jour courant. Avec `jourIds`, il paie ces jours du cycle en
 * cours (en retard dans le cycle, ou à venir : paiement en avance).
 */
export class CreerDepotDto extends AvecPaiementDto {
  @ApiPropertyOptional({
    type: [Number],
    description:
      "Identifiants des jours « à payer » du cycle en cours (retard ou avance). Absent = jour d'aujourd'hui.",
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  jourIds?: number[];
}
