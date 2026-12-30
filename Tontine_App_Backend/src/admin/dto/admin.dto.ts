import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  StatutMembre,
  StatutTransaction,
  TypeTransaction,
} from '../../common/enums';
import { TypeActionAdmin } from '../entities/action-admin.entity';

/** Taille de page par défaut et maximale des listes admin. */
export const LIMITE_PAR_DEFAUT = 20;
export const LIMITE_MAX = 100;

/** Pagination commune (`?page=1&limite=20`). */
export class PaginationDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: LIMITE_PAR_DEFAUT, maximum: LIMITE_MAX })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LIMITE_MAX)
  limite: number = LIMITE_PAR_DEFAUT;
}

/** `GET /admin/membres` : recherche par nom ou téléphone, filtre de statut. */
export class RechercheMembresDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Partie du nom ou du téléphone.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  recherche?: string;

  @ApiPropertyOptional({ enum: StatutMembre })
  @IsOptional()
  @IsEnum(StatutMembre)
  statut?: StatutMembre;

  @ApiPropertyOptional({
    enum: ['oui'],
    description: 'Seulement les comptes bloqués après trop d’essais ratés.',
  })
  @IsOptional()
  @IsIn(['oui'])
  bloque?: 'oui';
}

/** `GET /admin/transactions` : filtres de membre, groupe, statut, type et période (AAAA-MM-JJ). */
export class RechercheTransactionsDto extends PaginationDto {
  @ApiPropertyOptional({ description: "Transactions d'un seul membre." })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  membreId?: number;

  @ApiPropertyOptional({ description: "Transactions d'un seul groupe." })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  groupeId?: number;

  @ApiPropertyOptional({ enum: StatutTransaction })
  @IsOptional()
  @IsEnum(StatutTransaction)
  statut?: StatutTransaction;

  @ApiPropertyOptional({ enum: TypeTransaction })
  @IsOptional()
  @IsEnum(TypeTransaction)
  type?: TypeTransaction;

  @ApiPropertyOptional({ description: 'Date de début incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  du?: string;

  @ApiPropertyOptional({ description: 'Date de fin incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  au?: string;
}

/** `GET /admin/actions` : journal, filtres de membre, d'action et de période. */
export class RechercheActionsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Actions sur un seul membre.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  membreId?: number;

  @ApiPropertyOptional({ enum: TypeActionAdmin })
  @IsOptional()
  @IsEnum(TypeActionAdmin)
  action?: TypeActionAdmin;

  @ApiPropertyOptional({ description: 'Date de début incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  du?: string;

  @ApiPropertyOptional({ description: 'Date de fin incluse (AAAA-MM-JJ).' })
  @IsOptional()
  @IsDateString()
  au?: string;
}

/** `PATCH /admin/membres/:id/statut`. */
export class ChangerStatutMembreDto {
  @ApiProperty({ enum: StatutMembre })
  @IsEnum(StatutMembre)
  statut!: StatutMembre;

  @ApiPropertyOptional({ description: 'Motif (gardé dans le journal).' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  motif?: string;
}

/** Réponse paginée commune. */
export interface PageResultat<T> {
  elements: T[];
  total: number;
  page: number;
  limite: number;
}
