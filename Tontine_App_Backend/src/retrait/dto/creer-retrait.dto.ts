import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  ValidateIf,
} from 'class-validator';

export class CreerRetraitDto {
  @ApiProperty({
    description:
      'Cycle dont on retire l’argent (id de GET /retraits/cycles). Cycle en cours non bouclé : seulement `total`.',
  })
  @IsInt()
  @IsPositive()
  cycleId!: number;

  @ApiPropertyOptional({
    description:
      'Montant à retirer (devise du pays). Exclusif avec total. Seulement sur un cycle fini (terminé ou bouclé).',
  })
  @ValidateIf((o: CreerRetraitDto) => !o.total)
  @IsInt()
  @IsPositive()
  montant?: number;

  @ApiPropertyOptional({
    description:
      'Vider le cycle choisi (« Tout retirer »). Exclusif avec montant.',
  })
  @ValidateIf((o: CreerRetraitDto) => !o.montant)
  @IsBoolean()
  @IsOptional()
  total?: boolean;

  @ApiProperty({
    description:
      'Jeton de retrait JWT (audience tontine-retrait, durée 5 min).',
  })
  @IsString()
  jetonRetrait!: string;

  @ApiPropertyOptional({
    description:
      "Moyen de paiement choisi pour recevoir l'argent (id de GET /pays). Doit permettre le retrait dans le pays du membre. Absent : FedaPay détecte l'opérateur.",
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  moyenPaiementId?: number;
}
