import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { ConnexionDto } from '../auth/dto/connexion.dto';
import { Public } from '../common/decorators/public.decorator';
import { Role } from '../common/enums';
import { Membre } from '../membre/entities/membre.entity';
import {
  COOKIE_SESSION_ADMIN,
  DUREE_SESSION_ADMIN_MS,
  lireCookie,
  OPTIONS_COOKIE_ADMIN,
} from './cookie-session.util';

const SESSION_ADMIN = {
  roleExige: Role.ADMIN,
  dureeMs: DUREE_SESSION_ADMIN_MS,
};

/**
 * Session du site administrateur. Le jeton de rafraîchissement voyage
 * uniquement dans un cookie httpOnly : il n'apparaît jamais dans une réponse.
 * Seul le jeton d'accès (courte durée) est renvoyé, et le site le garde en mémoire.
 * L'application mobile n'utilise pas ces routes (voir `/auth`).
 */
@ApiTags('admin')
@Public()
@Controller('admin/auth')
export class AuthAdminController {
  constructor(private readonly auth: AuthService) {}

  @Post('connexion')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary:
      'Connexion au site administrateur : cookie httpOnly + jeton d’accès. 403 si le compte n’est pas admin.',
  })
  async connexion(
    @Body() dto: ConnexionDto,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ accessToken: string; membre: Membre }> {
    const { accessToken, refreshToken, membre } = await this.auth.seConnecter(
      dto,
      SESSION_ADMIN,
    );
    this.poserCookie(reponse, refreshToken);
    return { accessToken, membre };
  }

  @Post('rafraichir')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Nouveau jeton d’accès à partir du cookie de session.',
  })
  async rafraichir(
    @Req() requete: Request,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<{ accessToken: string }> {
    const jeton = lireCookie(requete.headers.cookie, COOKIE_SESSION_ADMIN);
    if (!jeton) throw new UnauthorizedException('Aucune session ouverte.');
    const { accessToken, refreshToken } = await this.auth.rafraichir(
      jeton,
      SESSION_ADMIN,
    );
    this.poserCookie(reponse, refreshToken);
    return { accessToken };
  }

  @Post('deconnexion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Ferme la session et efface le cookie.' })
  async deconnexion(
    @Req() requete: Request,
    @Res({ passthrough: true }) reponse: Response,
  ): Promise<void> {
    const jeton = lireCookie(requete.headers.cookie, COOKIE_SESSION_ADMIN);
    if (jeton) await this.auth.seDeconnecter(jeton);
    reponse.clearCookie(COOKIE_SESSION_ADMIN, OPTIONS_COOKIE_ADMIN);
  }

  private poserCookie(reponse: Response, jeton: string): void {
    reponse.cookie(COOKIE_SESSION_ADMIN, jeton, {
      ...OPTIONS_COOKIE_ADMIN,
      maxAge: DUREE_SESSION_ADMIN_MS,
    });
  }
}
