import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApercuRetraitDto } from '../common/dto/apercu-retrait.dto';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Membre } from '../membre/entities/membre.entity';
import {
  ApercuGroupeDto,
  ChoixToursDto,
  CodeInvitationDto,
  CreerGroupeDto,
  LancerGroupeDto,
  OrdreGroupeDto,
  RejoindreGroupeDto,
  RetraitGroupeDto,
  VersementGroupeDto,
} from './dto/groupe.dto';
import { GroupeService } from './groupe.service';
import { RetraitGroupeService } from './retrait-groupe.service';
import { VersementGroupeService } from './versement-groupe.service';

@ApiTags('groupes')
@ApiBearerAuth()
@Controller('groupes')
export class GroupeController {
  constructor(
    private readonly groupeService: GroupeService,
    private readonly versementService: VersementGroupeService,
    private readonly retraitService: RetraitGroupeService,
  ) {}

  @ApiOperation({
    summary: 'Tailles, limites et règles à accepter pour un groupe.',
  })
  @Get('regles')
  regles() {
    return this.groupeService.regles();
  }

  @ApiOperation({ summary: 'Mes groupes, du plus récent au plus ancien.' })
  @Get()
  lister(@UtilisateurCourant() courant: Membre) {
    return this.groupeService.lister(courant.id);
  }

  @ApiOperation({
    summary:
      'Montants et dates d’un groupe avant de le créer (rien n’est gardé).',
  })
  @Post('apercu')
  @HttpCode(HttpStatus.OK)
  apercu(@Body() dto: ApercuGroupeDto, @UtilisateurCourant() courant: Membre) {
    return this.groupeService.apercu(courant.id, dto);
  }

  @ApiOperation({
    summary:
      'Mes groupes où j’ai quelque chose à payer ou à retirer (accueil).',
  })
  @Get('a-faire')
  aFaire(@UtilisateurCourant() courant: Membre) {
    return this.groupeService.aFaire(courant.id);
  }

  @ApiOperation({ summary: 'Créer un groupe et y prendre une ou des mains.' })
  @Post()
  creer(@Body() dto: CreerGroupeDto, @UtilisateurCourant() courant: Membre) {
    return this.groupeService.creer(courant.id, dto);
  }

  @ApiOperation({
    summary: "Voir un groupe avec son code d'invitation, avant d'entrer.",
  })
  @Post('invitation')
  @HttpCode(HttpStatus.OK)
  invitation(
    @Body() dto: CodeInvitationDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.invitation(courant.id, dto.code);
  }

  @ApiOperation({
    summary: "Entrer dans un groupe avec son code d'invitation.",
  })
  @Post('rejoindre')
  @HttpCode(HttpStatus.OK)
  rejoindre(
    @Body() dto: RejoindreGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.rejoindre(courant.id, dto);
  }

  @ApiOperation({
    summary: 'Détail de mon groupe. 404 si je n’en fais pas partie.',
  })
  @Get(':id')
  detail(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.consulter(id, courant.id);
  }

  @ApiOperation({
    summary:
      'Montant et frais d’un versement avant de payer (rien n’est créé).',
  })
  @Post(':id/apercu-versement')
  @HttpCode(HttpStatus.OK)
  apercuVersement(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChoixToursDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.versementService.apercu(id, courant.id, dto);
  }

  @ApiOperation({
    summary: 'Payer un ou plusieurs tours (en retard, en cours, en avance).',
  })
  @Post(':id/versements')
  verser(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersementGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.versementService.creer(id, courant.id, dto);
  }

  @ApiOperation({
    summary: "Aperçu d'un retrait de mon argent du groupe (frais, net).",
  })
  @Get(':id/apercu-retrait')
  apercuRetrait(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ApercuRetraitDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.retraitService.apercu(id, courant.id, query);
  }

  @ApiOperation({
    summary: 'Retirer mon argent du groupe vers Mobile Money.',
  })
  @Post(':id/retraits')
  retirer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RetraitGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.retraitService.creer(id, courant.id, dto);
  }

  @ApiOperation({ summary: 'Sortir d’un groupe pas encore lancé.' })
  @Post(':id/quitter')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitter(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ): Promise<void> {
    return this.groupeService.quitter(id, courant.id);
  }

  @ApiOperation({
    summary: 'Retirer un membre d’un groupe pas encore lancé (créateur).',
  })
  @Delete(':id/membres/:membreId')
  @HttpCode(HttpStatus.OK)
  retirerMembre(
    @Param('id', ParseIntPipe) id: number,
    @Param('membreId', ParseIntPipe) membreId: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.retirerMembre(id, courant.id, membreId);
  }

  @ApiOperation({
    summary: 'Proposer l’ordre des tours (créateur, groupe complet).',
  })
  @Patch(':id/ordre')
  proposerOrdre(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrdreGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.proposerOrdre(id, courant.id, dto.ordre);
  }

  @ApiOperation({
    summary:
      'Accepter l’ordre proposé. Envoyer l’ordre vu à l’écran : 409 s’il a changé.',
  })
  @Post(':id/accepter-ordre')
  @HttpCode(HttpStatus.OK)
  accepterOrdre(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrdreGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.accepterOrdre(id, courant.id, dto.ordre);
  }

  @ApiOperation({
    summary: 'Lancer le groupe : ordre et calendrier figés (créateur).',
  })
  @Post(':id/lancer')
  @HttpCode(HttpStatus.OK)
  lancer(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LancerGroupeDto,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.lancer(id, courant.id, dto.dateDepart);
  }

  @ApiOperation({ summary: 'Annuler un groupe pas encore lancé (créateur).' })
  @Post(':id/annuler')
  @HttpCode(HttpStatus.OK)
  annuler(
    @Param('id', ParseIntPipe) id: number,
    @UtilisateurCourant() courant: Membre,
  ) {
    return this.groupeService.annuler(id, courant.id);
  }
}
