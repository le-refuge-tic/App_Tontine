import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RetraitService } from './retrait.service';
import { CreerRetraitDto } from './dto/creer-retrait.dto';
import { ApercuRetraitCotisationDto } from './dto/apercu-retrait-cotisation.dto';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Membre } from '../membre/entities/membre.entity';

@ApiTags('retraits')
@ApiBearerAuth()
@Controller('retraits')
export class RetraitController {
  constructor(private readonly retraitService: RetraitService) {}

  @ApiOperation({
    summary:
      'Cycles du membre où il reste de l’argent (disponible, retrait partiel ' +
      'permis ou non), le plus récent d’abord.',
  })
  @Get('cycles')
  cycles(@UtilisateurCourant() courant: Membre) {
    return this.retraitService.cyclesRetirables(courant.id);
  }

  @ApiOperation({
    summary:
      "Aperçu d'un retrait de cotisation sur le cycle choisi (taux, retenue, " +
      'frais, net, fermeture du cycle). Lecture seule, sans jeton.',
  })
  @Get('apercu')
  apercu(
    @UtilisateurCourant() courant: Membre,
    @Query() query: ApercuRetraitCotisationDto,
  ) {
    return this.retraitService.apercu(courant.id, query);
  }

  @ApiOperation({
    summary: 'Initier un retrait de cotisation vers Mobile Money',
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  creer(@UtilisateurCourant() courant: Membre, @Body() dto: CreerRetraitDto) {
    return this.retraitService.creer(courant.id, dto);
  }
}
