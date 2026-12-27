import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";

/**
 * Fichier du cache local (voir `cacheLocal.ts`), dans le dossier cache privé de
 * l'app : pas copié dans les sauvegardes du téléphone, et le système peut
 * l'effacer s'il manque de place. Toute erreur est ignorée : sans ce fichier,
 * l'app attend simplement le serveur.
 */
const ACTIF = Platform.OS !== "web";
const fichier = () => new File(Paths.cache, "tontine-cache.json");

export async function lireFichierCache(): Promise<string | null> {
  if (!ACTIF) return null;
  try {
    const f = fichier();
    return f.exists ? await f.text() : null;
  } catch {
    return null;
  }
}

export function ecrireFichierCache(contenu: string): void {
  if (!ACTIF) return;
  try {
    fichier().writeSync(contenu);
  } catch {
    /* pas de place, dossier inaccessible… */
  }
}

export function effacerFichierCache(): void {
  if (!ACTIF) return;
  try {
    const f = fichier();
    if (f.exists) f.delete();
  } catch {
    /* rien à effacer */
  }
}
