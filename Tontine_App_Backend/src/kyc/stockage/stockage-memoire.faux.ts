import type { StockageFichiers } from './stockage-fichiers.interface';

/** Faux stockage, en mémoire, pour les tests. */
export class StockageMemoireFaux implements StockageFichiers {
  readonly fichiers = new Map<string, { contenu: Buffer; typeMime: string }>();
  /** Mettre à vrai pour simuler un stockage qui ne répond pas. */
  enPanne = false;

  deposer(cle: string, contenu: Buffer, typeMime: string): Promise<void> {
    if (this.enPanne) return Promise.reject(new Error('Stockage en panne'));
    this.fichiers.set(cle, { contenu, typeMime });
    return Promise.resolve();
  }

  lire(cle: string): Promise<Buffer> {
    const fichier = this.fichiers.get(cle);
    if (this.enPanne || !fichier) {
      return Promise.reject(new Error(`Fichier introuvable : ${cle}`));
    }
    return Promise.resolve(fichier.contenu);
  }
}
