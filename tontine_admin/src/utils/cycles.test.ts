import { describe, expect, it } from "vitest";
import type { CycleRetrait } from "../api/types";
import { decrireCycle, nomCycle } from "./cycles";

const cycle = (c: Partial<CycleRetrait>): CycleRetrait => ({
  id: 4,
  numero: 2,
  dateDebut: "2026-11-01",
  dateFin: "2026-11-30",
  statut: "termine",
  fermeLe: null,
  ...c,
});

describe("cycle d'un retrait", () => {
  it("nom court pour le tableau", () => {
    expect(nomCycle(cycle({}))).toBe("cycle n° 2");
  });

  it("cycle terminé : dates et statut", () => {
    expect(decrireCycle(cycle({}))).toBe("n° 2, du 1 nov. 2026 au 30 nov. 2026 · terminé");
  });

  it("cycle en cours", () => {
    expect(decrireCycle(cycle({ statut: "en_cours" }))).toMatch(/· en cours$/);
  });

  it("cycle fermé par un retrait : date de fermeture", () => {
    expect(decrireCycle(cycle({ statut: "termine", fermeLe: "2026-11-12" }))).toMatch(/· fermé le 12 nov\. 2026$/);
  });
});
