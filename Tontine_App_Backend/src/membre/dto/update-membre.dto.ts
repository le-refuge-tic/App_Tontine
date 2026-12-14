import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

/**
 * DTO de mise à jour d'un membre.
 * Le nom est modifiable par le membre, le numéro par un administrateur seulement.
 * Le password → /auth/changer-password
 * Le codeRetrait → /auth/code-retrait
 * Le role et statut → jamais modifiables par le client.
 */
export class UpdateMembreDto {
  @ApiPropertyOptional({ example: 'Alice Dupont' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100, {
    message: 'Le nom doit comporter entre 2 et 100 caractères.',
  })
  nom?: string;

  @ApiPropertyOptional({
    example: '0197000001',
    description:
      'Administrateur seulement. Numéro local ou avec indicatif, au format du pays du membre.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}
