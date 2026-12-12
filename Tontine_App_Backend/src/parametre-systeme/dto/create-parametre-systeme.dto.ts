import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateParametreSystemeDto {
  @ApiProperty({
    example: 'mise_minimale',
    description: 'Clé du paramètre (clé primaire).',
  })
  @IsString()
  @MaxLength(100)
  cle!: string;

  @ApiProperty({
    example: '500',
    description:
      'Valeur du paramètre (texte), contrôlée selon le paramètre (voir regles-parametres.ts).',
  })
  @IsString()
  @MaxLength(255)
  valeur!: string;

  @ApiPropertyOptional({
    example: 'Mise de base minimale (FCFA).',
    description: 'Description du paramètre.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
