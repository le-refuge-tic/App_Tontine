import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import {
  echapperHtml,
  estUrlRetourAppValide,
} from '../common/utils/retour-paiement.util';

/**
 * Page ouverte par FedaPay après un paiement (`callback_url`).
 *
 * Avec `?app=<adresse de l'application>` valide, elle renvoie aussitôt vers
 * l'application (qui ferme alors le navigateur toute seule) et affiche un
 * bouton de secours si le téléphone bloque la redirection automatique.
 * Sans `app` (ou adresse refusée) : simple message « vous pouvez fermer ».
 *
 * Cette page ne dit pas si le paiement a réussi : c'est le webhook FedaPay
 * qui fait foi, et l'application interroge le serveur.
 */
@Controller('paiement')
export class PaiementRetourController {
  @Public()
  @Get('retour')
  @ApiQuery({ name: 'app', required: false })
  retour(@Query('app') app: unknown, @Res() res: Response) {
    res.type('html').send(pageRetourPaiement(app));
  }
}

/** HTML de la page de retour (exporté pour les tests). */
export function pageRetourPaiement(app: unknown): string {
  const entete = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paiement terminé</title></head>
<body style="font-family:sans-serif;text-align:center;padding:48px 24px">
<h2>Paiement terminé</h2>`;

  if (!estUrlRetourAppValide(app)) {
    return `${entete}
<p>Vous pouvez fermer cette page et revenir dans l'application.</p>
</body></html>`;
  }

  // L'adresse n'est insérée que dans un attribut, échappée ; le script la
  // relit depuis le lien (aucune donnée insérée dans le code JavaScript).
  return `${entete}
<p>Retour dans l'application…</p>
<p><a id="retour" href="${echapperHtml(app)}" style="display:inline-block;padding:14px 24px;border-radius:12px;border:1px solid;text-decoration:none;font-weight:bold">Revenir dans l'application</a></p>
<script>window.location.replace(document.getElementById("retour").getAttribute("href"));</script>
</body></html>`;
}
