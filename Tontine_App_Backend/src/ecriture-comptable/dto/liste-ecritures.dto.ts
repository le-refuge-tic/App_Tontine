import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Filtre de `GET /ecritures-comptables`. */
export class ListeEcrituresDto {
  @ApiPropertyOptional({
    example: 5,
    description: 'Seulement les plus récentes. Absent = toutes.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite?: number;
}
