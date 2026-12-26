import * as SecureStore from "expo-secure-store";

/**
 * « Ce membre a une tontine » : gardé sur le téléphone pour ouvrir l'accueil
 * tout de suite au démarrage, sans attendre le serveur (qui peut être endormi).
 * Le serveur garde le dernier mot dès qu'il répond. Effacé à la déconnexion.
 */
const CLE = "tontine_souscription_connue";

let connue = false;

export const souscriptionConnue = () => connue;

/** À lire avant d'ouvrir la session. */
export async function restaurerSouscriptionConnue(): Promise<void> {
  connue = (await SecureStore.getItemAsync(CLE).catch(() => null)) === "1";
}

export function memoriserSouscription(existe: boolean): void {
  if (existe === connue) return;
  connue = existe;
  (existe ? SecureStore.setItemAsync(CLE, "1") : SecureStore.deleteItemAsync(CLE)).catch(() => {});
}
