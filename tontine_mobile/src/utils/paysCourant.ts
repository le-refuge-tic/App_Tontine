import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import { DEVISE_PAR_DEFAUT } from "@/constants/app";
import type { Pays } from "@/api/types";

/**
 * Pays du membre connecté : devise affichée et fuseau des dates.
 *
 * Petit magasin partagé (comme `presentation.ts`) : `formaterMontant` et les
 * fonctions de `dates.ts` le lisent sans recevoir le pays en paramètre.
 * `AuthProvider` le met à jour dès que le membre est connu. Il est aussi gardé
 * sur le téléphone pour afficher la bonne devise et la bonne heure dès le
 * démarrage, avant la réponse du serveur (ou hors connexion).
 *
 * Sans pays connu : symbole `DEVISE_PAR_DEFAUT` et heure du téléphone.
 */
export interface PaysCourant {
  /** Fuseau IANA (ex. « Africa/Lome »), ou null pour l'heure du téléphone. */
  fuseau: string | null;
  symboleDevise: string;
}

const CLE_PAYS_COURANT = "tontine_pays_courant";
const PAR_DEFAUT: PaysCourant = { fuseau: null, symboleDevise: DEVISE_PAR_DEFAUT };

let courant: PaysCourant = PAR_DEFAUT;
const abonnes = new Set<() => void>();

function changer(nouveau: PaysCourant): void {
  if (nouveau.fuseau === courant.fuseau && nouveau.symboleDevise === courant.symboleDevise) return;
  courant = nouveau;
  abonnes.forEach((rappel) => rappel());
}

function sAbonner(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

function lire(): PaysCourant {
  return courant;
}

/** Fuseau du pays courant (null = heure du téléphone). */
export function fuseauCourant(): string | null {
  return courant.fuseau;
}

/** Symbole de la devise du pays courant (ex. « FCFA »). */
export function symboleDeviseCourant(): string {
  return courant.symboleDevise;
}

/** Pays courant, avec nouveau rendu quand il change. */
export function usePaysCourant(): PaysCourant {
  return useSyncExternalStore(sAbonner, lire, lire);
}

/** Définit le pays courant et le garde sur le téléphone. */
export function definirPaysCourant(pays: Pick<Pays, "fuseau" | "symboleDevise">): void {
  const nouveau: PaysCourant = { fuseau: pays.fuseau, symboleDevise: pays.symboleDevise };
  changer(nouveau);
  SecureStore.setItemAsync(CLE_PAYS_COURANT, JSON.stringify(nouveau)).catch(() => {});
}

/** Relit le pays gardé sur le téléphone (au démarrage). Sans effet en cas d'erreur. */
export async function restaurerPaysCourant(): Promise<void> {
  try {
    const brut = await SecureStore.getItemAsync(CLE_PAYS_COURANT);
    if (!brut) return;
    const lu = JSON.parse(brut) as Partial<PaysCourant>;
    if (typeof lu.symboleDevise === "string") {
      changer({ fuseau: typeof lu.fuseau === "string" ? lu.fuseau : null, symboleDevise: lu.symboleDevise });
    }
  } catch {
    // Valeur illisible : on garde les valeurs par défaut.
  }
}
