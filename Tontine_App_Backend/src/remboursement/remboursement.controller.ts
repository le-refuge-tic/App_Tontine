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
import { RemboursementService } from './remboursement.service';
import { CreateRemboursementDto } from './dto/create-remboursement.dto';
import { UpdateRemboursementDto } from './dto/update-remboursement.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';

@ApiTags('remboursements')
@ApiBearerAuth()
@Controller('remboursements')
export class RemboursementController {
  constructor(private readonly service: RemboursementService) {}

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
  create(@Body() dto: CreateRemboursementDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRemboursementDto,
  ) {
    return this.service.update(id, dto);
  }

  // Suppression : voir DELETE /admin/remboursements/:id (journalisée).
}
