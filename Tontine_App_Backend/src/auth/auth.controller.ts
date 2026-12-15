import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService, ProfilMembre } from './auth.service';
import { InscriptionDto } from './dto/inscription.dto';
import { VerifierNumeroDto } from './dto/verifier-numero.dto';
import { ConnexionDto } from './dto/connexion.dto';
import { RafraichirDto } from './dto/rafraichir.dto';
import { ChangerPasswordDto } from './dto/changer-password.dto';
import { DefinirCodeRetraitDto } from './dto/definir-code-retrait.dto';
import { VerifierPasswordDto } from './dto/verifier-password.dto';
import { VerifierCodeRetraitDto } from './dto/verifier-code-retrait.dto';
import { Public } from '../common/decorators/public.decorator';
import { UtilisateurCourant } from '../common/decorators/utilisateur-courant.decorator';
import { Membre } from '../membre/entities/membre.entity';
import { VersionsAccepteesDto } from '../documents-legaux/dto/versions-acceptees.dto';

/** Limite stricte pour les routes d'authentification sensibles (10 req / 60 s). */
const THROTTLE_AUTH = { default: { ttl: 60000, limit: 10 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ── Routes publiques ─────────────────────────────────────────────

  @Public()
  @Throttle(THROTTLE_AUTH)
  @Post('inscription')
  @ApiOperation({ summary: "Inscription d'un nouveau membre." })
  inscrire(@Body() dto: InscriptionDto) {
    return this.authService.inscrire(dto);
  }

  @Public()
  @Throttle(THROTTLE_AUTH)
  @Post('verifier-numero')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Vérifie, avant l’inscription, qu’un numéro est valide (400 sinon) et libre (409 sinon).',
  })
  verifierNumero(@Body() dto: VerifierNumeroDto) {
    return this.authService.verifierNumero(dto);
  }

  @Public()
  @Throttle(THROTTLE_AUTH)
  @Post('connexion')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Connexion par téléphone + mot de passe.' })
  seConnecter(@Body() dto: ConnexionDto) {
    return this.authService.seConnecter(dto);
  }

  @Public()
  @Throttle(THROTTLE_AUTH)
  @Post('rafraichir')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Rotation du jeton de rafraîchissement. L'ancien est révoqué, un nouveau couple est émis.",
  })
  rafraichir(@Body() dto: RafraichirDto) {
    return this.authService.rafraichir(dto.refreshToken);
  }

  // ── Routes protégées (JWT requis) ────────────────────────────────

  @Post('deconnexion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Révoque le jeton de rafraîchissement fourni.' })
  seDeconnecter(@Body() dto: RafraichirDto) {
    return this.authService.seDeconnecter(dto.refreshToken);
  }

  @Get('moi')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Renvoie le membre connecté, avec son pays (indicatif, devise, moyens de paiement actifs) `documentsAAccepter` (textes légaux dont la version en cours n’est pas encore acceptée) et `codeRetraitDefini`.',
  })
  moi(@UtilisateurCourant() membre: Membre): Promise<ProfilMembre> {
    return this.authService.profil(membre.id);
  }

  @Post('accepter-documents')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Accepte les versions en cours des CGU et de la politique de confidentialité (400 si les versions envoyées ne sont plus en vigueur).',
  })
  accepterDocuments(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: VersionsAccepteesDto,
  ) {
    return this.authService.accepterDocuments(membre.id, dto);
  }

  @Throttle(THROTTLE_AUTH)
  @Post('changer-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Change le mot de passe et ferme toutes les sessions. Renvoie un nouveau couple de jetons pour cet appareil. 403 si l’ancien mot de passe est faux.',
  })
  changerPassword(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: ChangerPasswordDto,
  ) {
    return this.authService.changerPassword(membre.id, dto);
  }

  @Throttle(THROTTLE_AUTH)
  @Post('deconnecter-autres-appareils')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Ferme toutes les sessions du membre et renvoie un nouveau couple de jetons pour cet appareil.',
  })
  deconnecterAutresAppareils(@UtilisateurCourant() membre: Membre) {
    return this.authService.deconnecterAutresAppareils(membre);
  }

  @Throttle(THROTTLE_AUTH)
  @Post('verifier-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Vérifie le mot de passe avant le choix d’un nouveau code de retrait. 403 s’il est faux, 429 après trop d’essais.',
  })
  verifierPassword(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: VerifierPasswordDto,
  ) {
    return this.authService.verifierPassword(membre.id, dto.password);
  }

  @Throttle(THROTTLE_AUTH)
  @Post('code-retrait')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Définit ou change le code de retrait (5 chiffres). 400 si trop simple, 403 si le mot de passe est faux.',
  })
  definirCodeRetrait(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: DefinirCodeRetraitDto,
  ) {
    return this.authService.definirCodeRetrait(membre.id, dto);
  }

  @Throttle(THROTTLE_AUTH)
  @Post('code-retrait/verifier')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Vérifie le code de retrait. Si correct, renvoie un jeton de retrait à courte durée de vie.',
  })
  verifierCodeRetrait(
    @UtilisateurCourant() membre: Membre,
    @Body() dto: VerifierCodeRetraitDto,
  ) {
    return this.authService.verifierCodeRetrait(membre.id, dto.codeRetrait);
  }
}
