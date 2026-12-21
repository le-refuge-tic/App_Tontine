import { Logger, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { STOCKAGE_FICHIERS } from './stockage-fichiers.interface';
import type { StockageFichiers } from './stockage-fichiers.interface';
import { StockageNonConfigure } from './stockage-non-configure';
import { StockageS3 } from './stockage-s3';

/**
 * Choisit le stockage selon le `.env` : S3 si les cinq variables
 * `STOCKAGE_S3_*` sont remplies, sinon « non configuré » (503).
 */
export function creerStockage(config: ConfigService): StockageFichiers {
  const lire = (cle: string) => config.get<string>(cle)?.trim() ?? '';
  const reglages = {
    endpoint: lire('STOCKAGE_S3_ENDPOINT'),
    region: lire('STOCKAGE_S3_REGION') || 'auto',
    bucket: lire('STOCKAGE_S3_BUCKET'),
    accessKeyId: lire('STOCKAGE_S3_ACCESS_KEY_ID'),
    secretAccessKey: lire('STOCKAGE_S3_SECRET_ACCESS_KEY'),
  };
  const complet =
    reglages.endpoint &&
    reglages.bucket &&
    reglages.accessKeyId &&
    reglages.secretAccessKey;
  if (!complet) {
    new Logger('Stockage').warn(
      'Variables STOCKAGE_S3_* absentes : les photos KYC ne peuvent pas être enregistrées (503).',
    );
    return new StockageNonConfigure();
  }
  return new StockageS3(reglages);
}

export const fournisseurStockage: Provider = {
  provide: STOCKAGE_FICHIERS,
  useFactory: creerStockage,
  inject: [ConfigService],
};
