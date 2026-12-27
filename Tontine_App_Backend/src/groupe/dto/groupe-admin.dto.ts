import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../admin/dto/admin.dto';
import { StatutGroupe } from '../entities/groupe.entity';

/** `GET /admin/groupes` : recherche par nom, filtres de statut et de retards. */
export class RechercheGroupesDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Partie du nom du groupe.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  recherche?: string;

  @ApiPropertyOptional({ enum: StatutGroupe })
  @IsOptional()
  @IsEnum(StatutGroupe)
  statut?: StatutGroupe;

  @ApiPropertyOptional({
    enum: ['oui'],
    description: '« oui » : seulement les groupes où il reste un retard.',
  })
  @IsOptional()
  @IsIn(['oui'])
  retards?: 'oui';
}
