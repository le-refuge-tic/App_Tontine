import * as SecureStore from "expo-secure-store";

/**
 * Dernière notification déjà montrée en haut de l'écran, gardée sur le
 * téléphone pour chaque membre : à l'ouverture de l'app, celles arrivées
 * pendant qu'elle était fermée s'affichent une fois, pas à chaque ouverture.
 */
const prefixeCle = "tontine_notif_vue_";

/** 0 : rien de mémorisé. Lecture impossible : null (ne rien montrer d'ancien). */
export async function lireDerniereVue(membreId: number): Promise<number | null> {
  try {
    return Number(await SecureStore.getItemAsync(prefixeCle + membreId)) || 0;
  } catch {
    return null;
  }
}

export function memoriserDerniereVue(membreId: number, id: number): void {
  SecureStore.setItemAsync(prefixeCle + membreId, String(id)).catch(() => {});
}
