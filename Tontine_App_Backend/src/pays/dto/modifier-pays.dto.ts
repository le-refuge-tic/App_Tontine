import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/** Corps de PATCH /admin/pays/:code. */
export class ModifierPaysDto {
  @ApiPropertyOptional({
    description:
      "Ouvrir (true) ou fermer (false) le pays aux inscriptions. L'ouverture exige au moins un moyen de retrait actif.",
  })
  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}

/** Corps de PATCH /admin/pays/moyens-paiement/:id. */
export class ModifierMoyenPaiementDto {
  @ApiPropertyOptional({ description: 'Moyen utilisable ou non.' })
  @IsOptional()
  @IsBoolean()
  actif?: boolean;

  @ApiPropertyOptional({ description: 'Utilisable pour les dépôts.' })
  @IsOptional()
  @IsBoolean()
  collecte?: boolean;

  @ApiPropertyOptional({
    description: 'Utilisable pour les retraits (payout).',
  })
  @IsOptional()
  @IsBoolean()
  retrait?: boolean;
}
