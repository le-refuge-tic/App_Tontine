import { ServiceUnavailableException } from '@nestjs/common';
import type { StockageFichiers } from './stockage-fichiers.interface';

/**
 * Utilisé tant que les variables `STOCKAGE_S3_*` ne sont pas remplies : le
 * serveur démarre, mais l'envoi et la lecture des photos KYC répondent 503.
 */
export class StockageNonConfigure implements StockageFichiers {
  private erreur(): never {
    throw new ServiceUnavailableException(
      "Le stockage des pièces d'identité n'est pas encore configuré.",
    );
  }

  deposer(): Promise<void> {
    return Promise.resolve().then(() => this.erreur());
  }

  lire(): Promise<Buffer> {
    return Promise.resolve().then(() => this.erreur());
  }
}
