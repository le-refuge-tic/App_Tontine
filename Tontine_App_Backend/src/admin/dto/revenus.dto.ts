import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { TypeEcriture } from '../../common/enums';
import { PaginationDto } from './admin.dto';

/**
 * Ce que l'application gagne, d'après le type d'écriture lié à la caisse. Plus
 * précis que `SourceCaisse`, où les deux pénalités sont confondues.
 */
export const TYPES_REVENU = [
  TypeEcriture.FONDS_CAISSE,
  TypeEcriture.PENALITE_COTISATION,
  TypeEcriture.PENALITE,
  TypeEcriture.RETENUE_COTISATION,
  TypeEcriture.RETENUE_EPARGNE,
  TypeEcriture.INTERET,
  TypeEcriture.COMMISSION_GROUPE,
] as const;
export type TypeRevenu = (typeof TYPES_REVENU)[number];

/** `GET /admin/revenus/detail` : filtres de type et de période. */
export class RechercheRevenusDto extends PaginationDto {
  @ApiPropertyOptional({ enum: TYPES_REVENU })
  @IsOptional()
  @IsIn(TYPES_REVENU)
  type?: TypeRevenu;

  @ApiPropertyOptional({ description: 'Date de début incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  du?: string;

  @ApiPropertyOptional({ description: 'Date de fin incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  au?: string;
}

/** `GET /admin/revenus` : période facultative. */
export class PeriodeRevenusDto {
  @ApiPropertyOptional({ description: 'Date de début incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  du?: string;

  @ApiPropertyOptional({ description: 'Date de fin incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  au?: string;
}
