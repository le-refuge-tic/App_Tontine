/**
 * Stockage externe et privé des fichiers sensibles (photos KYC). Aucun fichier
 * n'est public : le serveur est le seul à les lire, pour un administrateur.
 *
 * Implémentations : `StockageS3` (tout service compatible S3 : Cloudflare R2,
 * Supabase Storage, Backblaze B2…), `StockageNonConfigure` (variables
 * `STOCKAGE_S3_*` absentes : 503) et `StockageMemoireFaux` (tests).
 */
export interface StockageFichiers {
  /** Enregistre un fichier. Lève une erreur si le stockage ne répond pas. */
  deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void>;
  /** Lit un fichier. Lève une erreur s'il n'existe pas. */
  lire(cle: string): Promise<Buffer>;
}

export const STOCKAGE_FICHIERS = Symbol('STOCKAGE_FICHIERS');
