import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { RechercheGroupesDto } from './dto/groupe-admin.dto';
import { GroupeAdminService } from './groupe-admin.service';

/** Tontines de groupe vues par l'administrateur (consultation seulement). */
@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/groupes')
export class GroupeAdminController {
  constructor(private readonly groupes: GroupeAdminService) {}

  @ApiOperation({
    summary: 'Groupes, le plus récent d’abord (nom, statut, retards).',
  })
  @Get()
  lister(@Query() filtres: RechercheGroupesDto) {
    return this.groupes.lister(filtres);
  }

  @ApiOperation({
    summary: 'Détail d’un groupe : réglages, membres, tours et retards.',
  })
  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.groupes.detail(id);
  }
}
