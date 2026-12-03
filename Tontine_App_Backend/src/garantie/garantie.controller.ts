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
import { GarantieService } from './garantie.service';
import { CreateGarantieDto } from './dto/create-garantie.dto';
import { UpdateGarantieDto } from './dto/update-garantie.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';

@ApiTags('garanties')
@ApiBearerAuth()
@Controller('garanties')
export class GarantieController {
  constructor(private readonly service: GarantieService) {}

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
  create(@Body() dto: CreateGarantieDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGarantieDto,
  ) {
    return this.service.update(id, dto);
  }

  // Suppression : voir DELETE /admin/garanties/:id (journalisée).
}
