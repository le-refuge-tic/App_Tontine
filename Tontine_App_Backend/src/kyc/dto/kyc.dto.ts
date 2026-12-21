import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '../../admin/dto/admin.dto';
import { StatutKyc, TypePieceIdentite } from '../entities/dossier-kyc.entity';

const nettoyer = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

/**
 * Champs texte de `POST /kyc` (formulaire `multipart/form-data`). Les photos
 * sont dans les champs fichiers `recto`, `verso` (sauf passeport) et `selfie`.
 */
export class SoumettreKycDto {
  @ApiProperty({ example: 'Alice Akouavi Dupont' })
  @Transform(nettoyer)
  @IsString()
  @Length(3, 150)
  nomComplet!: string;

  @ApiProperty({ example: '1990-05-14', description: 'AAAA-MM-JJ.' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'La date de naissance doit être au format AAAA-MM-JJ.',
  })
  dateNaissance!: string;

  @ApiProperty({ example: 'Cotonou, Akpakpa, rue 1234' })
  @Transform(nettoyer)
  @IsString()
  @Length(5, 255)
  adresse!: string;

  @ApiProperty({ enum: TypePieceIdentite })
  @IsEnum(TypePieceIdentite)
  typePiece!: TypePieceIdentite;

  @ApiProperty({ example: 'B1234567' })
  @Transform(nettoyer)
  @IsString()
  @Length(3, 50)
  numeroPiece!: string;
}

/** `GET /admin/kyc` : dossiers d'un statut (en attente par défaut). */
export class RechercheKycDto extends PaginationDto {
  @ApiPropertyOptional({ enum: StatutKyc, default: StatutKyc.EN_ATTENTE })
  @IsOptional()
  @IsEnum(StatutKyc)
  statut: StatutKyc = StatutKyc.EN_ATTENTE;
}

/** `POST /admin/kyc/:id/refuser`. */
export class RefuserKycDto {
  @ApiProperty({
    example: 'La photo du recto est floue.',
    description: 'Montré au membre.',
  })
  @Transform(nettoyer)
  @IsString()
  @Length(5, 500)
  motif!: string;
}
