import * as SecureStore from "expo-secure-store";

/**
 * Choix gardés sur le téléphone pour éviter de les refaire à chaque fois :
 * - le dernier pays choisi à l'inscription ou à la connexion ;
 * - le dernier moyen de paiement utilisé pour un retrait et pour un dépôt (par membre).
 * Perdus si l'application est réinstallée : on retombe alors sur le premier
 * élément de la liste. Les erreurs de lecture ou d'écriture sont ignorées.
 */
const CLE_DERNIER_PAYS = "tontine_dernier_pays";

/** Opération pour laquelle un moyen de paiement est retenu. */
export type UsageMoyen = "depot" | "retrait";
const cleMoyen = (usage: UsageMoyen, membreId: number) => `tontine_moyen_${usage}_${membreId}`;

/** Code du dernier pays choisi (ex. « TG »), ou null. */
export async function lireDernierPays(): Promise<string | null> {
  return SecureStore.getItemAsync(CLE_DERNIER_PAYS).catch(() => null);
}

export function enregistrerDernierPays(codePays: string): void {
  SecureStore.setItemAsync(CLE_DERNIER_PAYS, codePays).catch(() => {});
}

/** Id du dernier moyen de paiement utilisé pour cette opération, ou null. */
export async function lireDernierMoyen(usage: UsageMoyen, membreId: number): Promise<number | null> {
  const valeur = await SecureStore.getItemAsync(cleMoyen(usage, membreId)).catch(() => null);
  const id = valeur ? Number(valeur) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function enregistrerDernierMoyen(usage: UsageMoyen, membreId: number, moyenId: number): void {
  SecureStore.setItemAsync(cleMoyen(usage, membreId), String(moyenId)).catch(() => {});
}
