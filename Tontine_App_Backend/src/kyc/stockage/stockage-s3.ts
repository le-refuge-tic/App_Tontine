import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { StockageFichiers } from './stockage-fichiers.interface';

/** Réglages lus dans le `.env` (`STOCKAGE_S3_*`). */
export interface ReglagesStockageS3 {
  /** Adresse du service, ex. `https://<compte>.r2.cloudflarestorage.com`. */
  endpoint: string;
  /** Région (`auto` pour Cloudflare R2). */
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

/**
 * Stockage dans un « bucket » privé compatible S3. Le fournisseur se change
 * dans le `.env`, sans toucher au code.
 */
export class StockageS3 implements StockageFichiers {
  private readonly client: S3Client;

  constructor(private readonly reglages: ReglagesStockageS3) {
    this.client = new S3Client({
      endpoint: reglages.endpoint,
      region: reglages.region,
      // Adresse `endpoint/bucket/cle` : comprise par tous les services S3.
      forcePathStyle: true,
      credentials: {
        accessKeyId: reglages.accessKeyId,
        secretAccessKey: reglages.secretAccessKey,
      },
    });
  }

  async deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.reglages.bucket,
        Key: cle,
        Body: contenu,
        ContentType: typeMime,
      }),
    );
  }

  async lire(cle: string): Promise<Buffer> {
    const reponse = await this.client.send(
      new GetObjectCommand({ Bucket: this.reglages.bucket, Key: cle }),
    );
    if (!reponse.Body) {
      throw new Error(`Fichier vide ou introuvable : ${cle}`);
    }
    return Buffer.from(await reponse.Body.transformToByteArray());
  }
}
