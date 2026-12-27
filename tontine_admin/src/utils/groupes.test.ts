import { describe, expect, it } from "vitest";
import type { TourGroupe } from "../api/types";
import { etatTour, nombreMains } from "./groupes";

const tour = (numero: number, statut: "ouvert" | "cloture" | null, enRetard = false): TourGroupe => ({
  numero,
  date: "2026-12-26",
  membreId: numero,
  nom: "Awa",
  argent: statut && {
    statut,
    recu: 0,
    commission: 0,
    impayes: enRetard ? [{ membreId: 9, nom: "Bio", reste: 500 }] : [],
    payesParAutrui: [],
  },
});

describe("groupes", () => {
  it("accorde le nombre de mains", () => {
    expect([nombreMains(1), nombreMains(2)]).toEqual(["1 main", "2 mains"]);
  });

  it("un impayé n'est un retard qu'après la clôture du tour", () => {
    const tours = [tour(1, "cloture"), tour(2, "cloture", true), tour(3, "ouvert", true), tour(4, "ouvert", true)];
    expect(tours.map((t) => etatTour(t, tours))).toEqual(["complet", "retards", "prochain", "a_venir"]);
  });

  it("groupe pas encore lancé : tous les tours sont à venir", () => {
    const tours = [tour(1, null), tour(2, null)];
    expect(tours.map((t) => etatTour(t, tours))).toEqual(["a_venir", "a_venir"]);
  });
});
