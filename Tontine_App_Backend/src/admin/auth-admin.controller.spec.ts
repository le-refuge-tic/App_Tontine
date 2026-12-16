/**
 * Session du site administrateur : le jeton de rafraîchissement ne sort que
 * dans un cookie httpOnly, jamais dans une réponse.
 */
import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { Role } from '../common/enums';
import { Membre } from '../membre/entities/membre.entity';
import { AuthAdminController } from './auth-admin.controller';
import {
  COOKIE_SESSION_ADMIN,
  DUREE_SESSION_ADMIN_MS,
  lireCookie,
} from './cookie-session.util';

describe('lireCookie', () => {
  it('trouve le bon cookie parmi plusieurs', () => {
    expect(lireCookie('a=1; session_admin=abc; b=2', 'session_admin')).toBe(
      'abc',
    );
  });

  it('renvoie null sans en-tête, sans le cookie, ou si un nom ressemble', () => {
    expect(lireCookie(undefined, 'session_admin')).toBeNull();
    expect(lireCookie('a=1', 'session_admin')).toBeNull();
    expect(lireCookie('x_session_admin=abc', 'session_admin')).toBeNull();
    expect(lireCookie('session_admin=', 'session_admin')).toBeNull();
  });
});

describe('AuthAdminController', () => {
  const admin = Object.assign(new Membre(), { id: 1, role: Role.ADMIN });
  const attendu = { roleExige: Role.ADMIN, dureeMs: DUREE_SESSION_ADMIN_MS };
  const auth = {
    seConnecter: jest.fn(),
    rafraichir: jest.fn(),
    seDeconnecter: jest.fn(),
  };
  const cookie = jest.fn();
  const clearCookie = jest.fn();
  const reponse = { cookie, clearCookie } as unknown as Response;
  const requete = (entete?: string) =>
    ({ headers: { cookie: entete } }) as Request;
  const controleur = new AuthAdminController(auth as unknown as AuthService);

  beforeEach(() => jest.clearAllMocks());

  it('connexion : rôle admin exigé, cookie protégé, jeton absent du corps', async () => {
    auth.seConnecter.mockResolvedValue({
      accessToken: 'acces',
      refreshToken: 'secret',
      membre: admin,
    });
    const dto = { phone: '0197000000', password: 'x' };

    const corps = await controleur.connexion(dto, reponse);

    expect(auth.seConnecter).toHaveBeenCalledWith(dto, attendu);
    expect(corps).toEqual({ accessToken: 'acces', membre: admin });
    expect(cookie).toHaveBeenCalledWith(
      COOKIE_SESSION_ADMIN,
      'secret',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        maxAge: DUREE_SESSION_ADMIN_MS,
      }),
    );
  });

  it('rafraichir : sans cookie, 401 sans appeler le service', async () => {
    await expect(controleur.rafraichir(requete(), reponse)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(auth.rafraichir).not.toHaveBeenCalled();
  });

  it('rafraichir : remplace le cookie et ne renvoie que le jeton d’accès', async () => {
    auth.rafraichir.mockResolvedValue({
      accessToken: 'acces2',
      refreshToken: 'secret2',
    });
    const corps = await controleur.rafraichir(
      requete('session_admin=secret'),
      reponse,
    );
    expect(auth.rafraichir).toHaveBeenCalledWith('secret', attendu);
    expect(corps).toEqual({ accessToken: 'acces2' });
    expect(cookie).toHaveBeenCalledWith(
      COOKIE_SESSION_ADMIN,
      'secret2',
      expect.anything(),
    );
  });

  it('deconnexion : révoque le jeton et efface le cookie', async () => {
    await controleur.deconnexion(requete('session_admin=secret'), reponse);
    expect(auth.seDeconnecter).toHaveBeenCalledWith('secret');
    expect(clearCookie).toHaveBeenCalledWith(
      COOKIE_SESSION_ADMIN,
      expect.objectContaining({ path: '/api/v1/admin/auth' }),
    );
  });
});
