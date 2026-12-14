import {
  Controller,
  DefaultValuePipe,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { TransactionService } from './transaction.service';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';

@ApiTags('transactions')
@ApiBearerAuth()
@Controller('transactions')
export class TransactionController {
  constructor(private readonly service: TransactionService) {}

  @ApiOperation({ summary: 'Lister les transactions (paginees)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limite', required: false, type: Number })
  @Get()
  findAll(
    @UtilisateurCourant() courant: Membre,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limite', new DefaultValuePipe(20), ParseIntPipe) limite: number,
  ) {
    const skip = (page - 1) * limite;
    const membreId = courant.role === Role.ADMIN ? undefined : courant.id;
    return this.service.findAll(membreId, { skip, take: limite });
  }

  @ApiOperation({
    summary:
      'Detail transaction (depot en attente : statut verifie chez FedaPay)',
  })
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    const membreId = courant.role === Role.ADMIN ? undefined : courant.id;
    return this.service.findOneAJour(id, membreId);
  }

  @ApiOperation({
    summary:
      'Annuler un de ses depots en attente (renvoie son etat reel : annule, ou reussi si deja paye)',
  })
  @HttpCode(200)
  @Post(':id/annuler')
  annuler(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.service.annuler(id, courant.id);
  }
}
