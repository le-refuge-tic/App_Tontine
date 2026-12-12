import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ParametreSystemeService } from './parametre-systeme.service';
import { CreateParametreSystemeDto } from './dto/create-parametre-systeme.dto';
import { UpdateParametreSystemeDto } from './dto/update-parametre-systeme.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Membre } from '../membre/entities/membre.entity';

/** Paramètres système — admin seulement. */
@ApiTags('parametres-systeme')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('parametres-systeme')
export class ParametreSystemeController {
  constructor(private readonly service: ParametreSystemeService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':cle')
  findOne(@Param('cle') cle: string) {
    return this.service.findOne(cle);
  }

  @Post()
  @ApiOperation({
    summary:
      'Crée un paramètre (409 si la clé existe déjà). Valeur contrôlée, action journalisée.',
  })
  create(
    @UtilisateurCourant() admin: Membre,
    @Body() dto: CreateParametreSystemeDto,
  ) {
    return this.service.create(admin.id, dto);
  }

  @Patch(':cle')
  @ApiOperation({
    summary:
      'Modifie la valeur et/ou la description (la clé ne change pas). Valeur contrôlée (entier, pourcentage…), action journalisée avec l’ancienne valeur.',
  })
  update(
    @UtilisateurCourant() admin: Membre,
    @Param('cle') cle: string,
    @Body() dto: UpdateParametreSystemeDto,
  ) {
    return this.service.update(admin.id, cle, dto);
  }

  // Suppression : voir DELETE /admin/parametres-systeme/:cle (journalisée).
}
