import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';
import { ScoreService } from './score.service';

@ApiTags('score')
@ApiBearerAuth()
@Controller()
export class ScoreController {
  constructor(private readonly service: ScoreService) {}

  @Get('membres/moi/score')
  @ApiOperation({
    summary:
      'Score de fiabilité actuel du membre connecté : score, niveau, détail par critère et progression (prochain niveau, série de jours, score possible).',
  })
  monScore(@UtilisateurCourant() courant: Membre) {
    return this.service.scoreMembre(courant.id);
  }

  @Get('admin/membres/:id/score')
  @Roles(Role.ADMIN)
  @ApiOperation({
    summary:
      "Score de fiabilité d'un membre : score actuel et historique quotidien. Admin seulement.",
  })
  scoreMembre(@Param('id', ParseIntPipe) id: number) {
    return this.service.scoreAdmin(id);
  }
}
