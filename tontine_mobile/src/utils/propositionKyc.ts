import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";

/**
 * Mémorise, sur le téléphone et pour chaque membre, si la vérification
 * d'identité lui a déjà été proposée (une seule fois, après l'inscription ou
 * à la première ouverture de cette version). Le KYC n'est jamais imposé :
 * « Plus tard » ferme la proposition pour de bon ; le bandeau prend le relais.
 *
 * - "chargement" : valeur pas encore lue ;
 * - "a_voir"     : jamais proposée, GateNavigation ouvre l'écran ;
 * - "vue"        : déjà proposée.
 */
export type EtatPropositionKyc = "chargement" | "a_voir" | "vue";

const prefixeCle = "tontine_kyc_propose_";

let membreLu: number | null = null;
let etatActuel: EtatPropositionKyc = "chargement";
const abonnes = new Set<() => void>();

function changerEtat(membreId: number, nouvel: EtatPropositionKyc): void {
  // Réponse arrivée après un changement de compte : ignorée.
  if (membreId !== membreLu) return;
  etatActuel = nouvel;
  abonnes.forEach((rappel) => rappel());
}

function sAbonner(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

function lireEtat(): EtatPropositionKyc {
  return etatActuel;
}

function lancerLecture(membreId: number): void {
  if (membreLu === membreId) return;
  membreLu = membreId;
  etatActuel = "chargement";
  SecureStore.getItemAsync(prefixeCle + membreId)
    .then((valeur) => changerEtat(membreId, valeur === "1" ? "vue" : "a_voir"))
    // Lecture impossible : ne pas bloquer le membre avec la proposition.
    .catch(() => changerEtat(membreId, "vue"));
}

/** État de la proposition pour ce membre (undefined : pas encore chargé). */
export function useEtatPropositionKyc(membreId: number | undefined): EtatPropositionKyc {
  if (membreId !== undefined) lancerLecture(membreId);
  const etat = useSyncExternalStore(sAbonner, lireEtat, lireEtat);
  return membreId === undefined ? "chargement" : etat;
}

/** « Plus tard », dossier envoyé ou écran quitté : ne plus proposer. */
export async function marquerPropositionKycVue(membreId: number): Promise<void> {
  changerEtat(membreId, "vue");
  await SecureStore.setItemAsync(prefixeCle + membreId, "1").catch(() => {});
}
