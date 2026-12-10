import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';

@Controller('paiement')
export class PaiementRetourController {
  @Public()
  @Get('retour')
  retour(@Res() res: Response) {
    res.type('html').send(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paiement terminé</title></head>
<body style="font-family:sans-serif;text-align:center;padding:48px 24px">
<h2>Paiement terminé</h2>
<p>Vous pouvez fermer cette page et revenir dans l'application.</p>
</body></html>`);
  }
}
