import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';
import { type PaysAdmin, PaysService } from './pays.service';
import { Pays } from './entities/pays.entity';
import { MoyenPaiement } from './entities/moyen-paiement.entity';
import {
  ModifierMoyenPaiementDto,
  ModifierPaysDto,
} from './dto/modifier-pays.dto';

/** Liste publique des pays (sélecteur de l'inscription et de la connexion). */
@ApiTags('pays')
@Controller('pays')
export class PaysController {
  constructor(private readonly pays: PaysService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary:
      'Pays ouverts, et pays fermés qui ont encore des membres (connexion), avec indicatif, devise et moyens de paiement',
  })
  lister(): Promise<Pays[]> {
    return this.pays.listerPublics();
  }
}

/** Gestion des pays par l'administrateur (journalisée). */
@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/pays')
export class PaysAdminController {
  constructor(private readonly pays: PaysService) {}

  @Get()
  @ApiOperation({
    summary:
      'Tous les pays, actifs ou non, avec leurs moyens et leur nombre de membres',
  })
  listerTous(): Promise<PaysAdmin[]> {
    return this.pays.listerPourAdmin();
  }

  @Patch('moyens-paiement/:id')
  @ApiOperation({ summary: 'Activer / désactiver un moyen de paiement' })
  modifierMoyen(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ModifierMoyenPaiementDto,
  ): Promise<MoyenPaiement> {
    return this.pays.modifierMoyenPaiement(admin.id, id, dto);
  }

  @Patch(':code')
  @ApiOperation({ summary: 'Ouvrir / fermer un pays aux inscriptions' })
  modifier(
    @UtilisateurCourant() admin: Membre,
    @Param('code') code: string,
    @Body() dto: ModifierPaysDto,
  ): Promise<Pays> {
    return this.pays.modifierPays(admin.id, code, dto);
  }
}
