import { EST_MODE_DEMO } from "@/constants/env";
import { delaiDemo, cycleDemo, lancerCycleDemo, prochainCycleDemo } from "./fixtures";
import { requete, ErreurApi } from "./client";
import type { Cycle, CycleAvecJours, ProchainCycle } from "./types";

/** GET /cycles — cycles du membre connecté (sans jours chargés). */
export async function listerCycles(): Promise<Cycle[]> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return [cycleDemo];
  }
  return requete<Cycle[]>("/cycles");
}

/**
 * GET /cycles/en-cours — cycle actif du membre avec ses jours.
 * Renvoie null si aucun cycle n'est en cours (404 du backend).
 */
export async function obtenirCycleEnCours(): Promise<CycleAvecJours | null> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return cycleDemo;
  }
  try {
    return await requete<CycleAvecJours>("/cycles/en-cours");
  } catch (e) {
    if (e instanceof ErreurApi && e.statut === 404) return null;
    throw e;
  }
}

/** GET /cycles/prochain — cycle déjà lancé qui commence plus tard, ou null. */
export async function obtenirProchainCycle(): Promise<ProchainCycle | null> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return prochainCycleDemo();
  }
  // Sans cycle à venir, le serveur répond 200 avec un corps vide : `requete`
  // renvoie alors undefined, que React Query refuse. On le ramène à null.
  return (await requete<ProchainCycle | null>("/cycles/prochain")) ?? null;
}

/**
 * POST /cycles/nouveau — lance le cycle suivant au jour de départ choisi.
 * `miseBase` facultative : absente = mise actuelle. Le serveur contrôle les dates.
 */
export async function lancerNouveauCycle(params: {
  dateDebut: string;
  miseBase?: number;
}): Promise<ProchainCycle> {
  if (EST_MODE_DEMO) {
    await delaiDemo();
    return lancerCycleDemo(params.dateDebut, params.miseBase ?? cycleDemo.miseBase);
  }
  return requete<ProchainCycle>("/cycles/nouveau", { method: "POST", body: params });
}
