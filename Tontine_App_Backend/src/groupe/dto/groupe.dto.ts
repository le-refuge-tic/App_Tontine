import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { AvecPaiementDto } from '../../common/dto/paiement-depot.dto';
import { ModeOrdreGroupe, RythmeGroupe } from '../entities/groupe.entity';

const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MESSAGE_DATE = 'La date doit être au format AAAA-MM-JJ.';
/** Montant ou nombre bien au-delà des limites réelles, contrôlées par le service. */
const ENTIER_MAX = 1_000_000_000;

class NombreMainsDto {
  @ApiProperty({ example: 2, description: 'Nombre de mains que je prends.' })
  @IsInt()
  @Min(1)
  @Max(ENTIER_MAX)
  mesMains!: number;
}

/** Corps de `POST /groupes/apercu` : le groupe avant sa création. */
export class ApercuGroupeDto extends NombreMainsDto {
  @ApiProperty({ example: 'Tontine du marché', minLength: 2, maxLength: 60 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 60)
  nom!: string;

  @ApiProperty({ example: 10, description: 'Taille du groupe, en mains.' })
  @IsInt()
  @Min(2)
  @Max(ENTIER_MAX)
  nombreMains!: number;

  @ApiProperty({
    example: 10000,
    description: 'Versement par main et par tour.',
  })
  @IsInt()
  @Min(1)
  @Max(ENTIER_MAX)
  cotisation!: number;

  @ApiProperty({ enum: RythmeGroupe })
  @IsEnum(RythmeGroupe)
  rythme!: RythmeGroupe;

  @ApiProperty({ enum: ModeOrdreGroupe })
  @IsEnum(ModeOrdreGroupe)
  modeOrdre!: ModeOrdreGroupe;

  @ApiProperty({ example: '2027-01-15', description: 'Date du premier tour.' })
  @Matches(FORMAT_DATE, { message: MESSAGE_DATE })
  dateDepart!: string;
}

/** Corps de `POST /groupes`. */
export class CreerGroupeDto extends ApercuGroupeDto {
  @ApiProperty({
    example: '1',
    description: 'Version des règles acceptées (GET /groupes/regles).',
  })
  @IsString()
  @Length(1, 20)
  versionRegles!: string;
}

/** Corps de `POST /groupes/invitation`. */
export class CodeInvitationDto {
  @ApiProperty({ example: 'ABCD2345' })
  @IsString()
  @Length(8, 20)
  code!: string;
}

/** Corps de `POST /groupes/rejoindre`. */
export class RejoindreGroupeDto extends NombreMainsDto {
  @ApiProperty({
    example: '1',
    description: 'Version des règles acceptées (GET /groupes/regles).',
  })
  @IsString()
  @Length(1, 20)
  versionRegles!: string;

  @ApiProperty({ example: 'ABCD2345' })
  @IsString()
  @Length(8, 20)
  code!: string;
}

/** Corps de `PATCH /groupes/:id/ordre` et `POST /groupes/:id/accepter-ordre`. */
export class OrdreGroupeDto {
  @ApiProperty({
    example: [7, 9, 7],
    description:
      'Identifiants des membres, du premier au dernier tour. Un membre y ' +
      'figure autant de fois qu’il a de mains.',
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  ordre!: number[];
}

/** Corps de `POST /groupes/:id/lancer`. */
export class LancerGroupeDto {
  @ApiPropertyOptional({
    example: '2027-01-20',
    description:
      'Nouvelle date de départ, acceptée seulement si celle prévue est passée.',
  })
  @IsOptional()
  @Matches(FORMAT_DATE, { message: MESSAGE_DATE })
  dateDepart?: string;
}

/** Corps de `POST /groupes/:id/apercu-versement` : tours à payer, pour moi ou un autre. */
export class ChoixToursDto {
  @ApiProperty({
    example: [3],
    description:
      'Numéros des tours à payer : en retard, en cours ou en avance. Toutes ' +
      'mes mains sont payées. Voir `argent.mesVersements` du groupe.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  tours!: number[];

  @ApiPropertyOptional({
    description:
      'Payer à la place de ce membre (créateur du groupe seulement) : ses ' +
      'tours en retard et le prochain tour.',
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  pourMembreId?: number;
}

/** Corps de `POST /groupes/:id/versements`. */
export class VersementGroupeDto extends IntersectionType(
  ChoixToursDto,
  AvecPaiementDto,
) {}

/** Corps de `POST /groupes/:id/retraits`. */
export class RetraitGroupeDto {
  @ApiPropertyOptional({
    description: 'Montant à retirer. Exclusif avec total.',
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  montant?: number;

  @ApiPropertyOptional({ description: 'Tout retirer. Exclusif avec montant.' })
  @IsOptional()
  @IsBoolean()
  total?: boolean;

  @ApiProperty({ description: 'Jeton de retrait (durée 5 min).' })
  @IsString()
  jetonRetrait!: string;

  @ApiPropertyOptional({ description: 'Moyen de paiement (id de GET /pays).' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  moyenPaiementId?: number;
}
