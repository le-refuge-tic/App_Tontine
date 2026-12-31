import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Role } from '../common/enums/role.enum';
import { Membre } from '../membre/entities/membre.entity';
import { AdminService } from './admin.service';
import { ExportService } from './export.service';
import { PilotageService } from './pilotage.service';
import { RevenusService } from './revenus.service';
import { PeriodeRevenusDto, RechercheRevenusDto } from './dto/revenus.dto';
import { SuppressionsAdminService } from './suppressions-admin.service';
import {
  ChangerStatutMembreDto,
  FiltresMembresDto,
  FiltresTransactionsDto,
  RechercheActionsDto,
  RechercheMembresDto,
  RechercheTransactionsDto,
} from './dto/admin.dto';

/**
 * Module admin minimal, utilisable depuis Swagger (`/api/docs`) avec le compte
 * administrateur. Toutes les routes exigent le rôle `admin`.
 */
@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly revenus: RevenusService,
    private readonly pilotage: PilotageService,
    private readonly exports: ExportService,
    private readonly suppressions: SuppressionsAdminService,
  ) {}

  @ApiOperation({
    summary:
      'Chiffres clés : membres par statut, soldes totaux, caisse de l’application, transactions en attente.',
  })
  @Get('tableau-de-bord')
  tableauDeBord() {
    return this.admin.tableauDeBord();
  }

  @ApiOperation({
    summary:
      'À traiter : dossiers KYC, retraits en attente depuis plus d’une heure, comptes bloqués, groupes en retard.',
  })
  @Get('a-traiter')
  aTraiter() {
    return this.pilotage.aTraiter();
  }

  @ApiOperation({
    summary:
      'Dépôts, retraits et inscriptions des 30 derniers jours, comparés aux 30 jours d’avant.',
  })
  @Get('activite')
  activite() {
    return this.pilotage.activite();
  }

  @ApiOperation({
    summary:
      'Liste paginée des membres (recherche nom / téléphone, filtres statut, compte bloqué et identité, tri).',
  })
  @Get('membres')
  listerMembres(@Query() filtres: RechercheMembresDto) {
    return this.admin.listerMembres(filtres);
  }

  @ApiOperation({
    summary:
      'Export CSV des membres filtrés (téléphones masqués, 10 000 lignes au plus). Journalisé.',
  })
  @Post('membres/export')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  exporterMembres(
    @UtilisateurCourant() admin: Membre,
    @Body() filtres: FiltresMembresDto,
  ) {
    return this.exports.membres(admin.id, filtres);
  }

  @ApiOperation({
    summary:
      'Fiche d’un membre : portefeuille, cycle en cours, projets, groupes, identité, blocage.',
  })
  @Get('membres/:id')
  ficheMembre(@Param('id', ParseIntPipe) id: number) {
    return this.admin.ficheMembre(id);
  }

  @ApiOperation({
    summary: 'Remet à zéro les essais ratés (connexion et code de retrait).',
  })
  @Post('membres/:id/debloquer')
  @HttpCode(HttpStatus.OK)
  debloquer(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.admin.debloquer(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Crée un mot de passe temporaire, renvoyé UNE SEULE FOIS : le transmettre au membre. Ferme ses sessions.',
  })
  @Post('membres/:id/reinitialiser-mot-de-passe')
  @HttpCode(HttpStatus.OK)
  reinitialiserMotDePasse(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.admin.reinitialiserMotDePasse(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Efface le code de retrait : le membre devra en définir un nouveau.',
  })
  @Post('membres/:id/reinitialiser-code-retrait')
  @HttpCode(HttpStatus.OK)
  reinitialiserCodeRetrait(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.admin.reinitialiserCodeRetrait(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Suspendre, réactiver ou clôturer un membre. La clôture exige des soldes à zéro et aucune transaction en attente.',
  })
  @Patch('membres/:id/statut')
  changerStatut(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangerStatutMembreDto,
  ) {
    return this.admin.changerStatut(admin.id, id, dto);
  }

  @ApiOperation({
    summary:
      'Liste paginée des transactions (recherche, filtres membre, statut, type, attente, période).',
  })
  @Get('transactions')
  listerTransactions(@Query() filtres: RechercheTransactionsDto) {
    return this.admin.listerTransactions(filtres);
  }

  @ApiOperation({
    summary:
      'Totaux de toutes les transactions filtrées, par devise : réussies et en attente.',
  })
  @Get('transactions/totaux')
  totauxTransactions(@Query() filtres: FiltresTransactionsDto) {
    return this.admin.totauxTransactions(filtres);
  }

  @ApiOperation({
    summary:
      'Export CSV des transactions filtrées (téléphones masqués, 10 000 lignes au plus). Journalisé.',
  })
  @Post('transactions/export')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  exporterTransactions(
    @UtilisateurCourant() admin: Membre,
    @Body() filtres: FiltresTransactionsDto,
  ) {
    return this.exports.transactions(admin.id, filtres);
  }

  @ApiOperation({
    summary:
      'Journal des actions d’administration (filtres membre, action, période).',
  })
  @Get('actions')
  listerActions(@Query() filtres: RechercheActionsDto) {
    return this.admin.listerActions(filtres);
  }

  @ApiOperation({
    summary:
      'Gains de l’application sur une période : total, par type et par mois.',
  })
  @Get('revenus')
  resumeRevenus(@Query() periode: PeriodeRevenusDto) {
    return this.revenus.resume(periode);
  }

  @ApiOperation({
    summary: 'Liste paginée de chaque gain (filtres type, période).',
  })
  @Get('revenus/detail')
  detailRevenus(@Query() filtres: RechercheRevenusDto) {
    return this.revenus.detail(filtres);
  }

  // ── Suppressions (journalisées, jamais sur des données payées) ──────────

  @ApiOperation({
    summary: 'Supprime un jour de cotisation jamais payé. Journalisé.',
  })
  @Delete('jours-cotisation/:id')
  supprimerJour(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerJour(admin.id, id);
  }

  @ApiOperation({
    summary: 'Supprime un cycle sans paiement (et ses jours). Journalisé.',
  })
  @Delete('cycles/:id')
  supprimerCycle(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerCycle(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Supprime une souscription sans paiement (cycles et jours compris). Journalisé.',
  })
  @Delete('souscriptions/:id')
  supprimerSouscription(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerSouscription(admin.id, id);
  }

  @ApiOperation({
    summary:
      'Supprime un prêt sans garantie, remboursement ni écriture. Journalisé.',
  })
  @Delete('prets/:id')
  supprimerPret(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerPret(admin.id, id);
  }

  @ApiOperation({ summary: 'Supprime une garantie. Journalisé.' })
  @Delete('garanties/:id')
  supprimerGarantie(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerGarantie(admin.id, id);
  }

  @ApiOperation({
    summary: 'Supprime un remboursement sans écriture. Journalisé.',
  })
  @Delete('remboursements/:id')
  supprimerRemboursement(
    @UtilisateurCourant() admin: Membre,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.suppressions.supprimerRemboursement(admin.id, id);
  }

  @ApiOperation({
    summary: 'Supprime un paramètre système non indispensable. Journalisé.',
  })
  @Delete('parametres-systeme/:cle')
  supprimerParametre(
    @UtilisateurCourant() admin: Membre,
    @Param('cle') cle: string,
  ) {
    return this.suppressions.supprimerParametre(admin.id, cle);
  }
}
