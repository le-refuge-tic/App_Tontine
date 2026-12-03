import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JourCotisationService } from './jour-cotisation.service';
import { CreateJourCotisationDto } from './dto/create-jour-cotisation.dto';
import { UpdateJourCotisationDto } from './dto/update-jour-cotisation.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';

@ApiTags('jours-cotisation')
@ApiBearerAuth()
@Controller('jours-cotisation')
export class JourCotisationController {
  constructor(private readonly service: JourCotisationService) {}

  @Get()
  findAll(@UtilisateurCourant() courant: Membre) {
    return this.service.findAll(
      courant.role === Role.ADMIN ? undefined : courant.id,
    );
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.service.findOne(
      id,
      courant.role === Role.ADMIN ? undefined : courant.id,
    );
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateJourCotisationDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateJourCotisationDto,
  ) {
    return this.service.update(id, dto);
  }

  // Suppression : voir DELETE /admin/jours-cotisation/:id (journalisée, jamais sur des données payées).
}
