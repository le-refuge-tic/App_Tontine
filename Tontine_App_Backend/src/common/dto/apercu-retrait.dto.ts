import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsPositive } from 'class-validator';

/**
 * Paramètres des aperçus de retrait (`GET /retraits/apercu`, `GET /epargnes/:id/apercu-retrait`).
 * `montant` et `total` sont exclusifs (vérifié par le service).
 */
export class ApercuRetraitDto {
  @ApiPropertyOptional({
    description: 'Montant à retirer (FCFA). Exclusif avec `total`.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  montant?: number;

  @ApiPropertyOptional({
    description: 'Aperçu du retrait de tout le solde. Exclusif avec `montant`.',
  })
  @IsOptional()
  // Les paramètres de requête arrivent en chaîne : « true »/« false » → booléen.
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  total?: boolean;
}
