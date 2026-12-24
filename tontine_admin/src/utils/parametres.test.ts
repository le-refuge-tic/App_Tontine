import { describe, expect, it } from "vitest";
import type { Parametre } from "../api/types";
import { formaterValeur, grouperParametres, lireSaisie } from "./parametres";

const parametre = (p: Partial<Parametre>): Parametre => ({
  cle: "mise_minimale",
  valeur: "500",
  description: null,
  regle: null,
  sansEffet: false,
  ...p,
});

describe("paramètres", () => {
  it("saisie d'un pourcentage : virgule acceptée, hors limites refusé", () => {
    const regle = { nature: "pourcentage" } as const;
    expect(lireSaisie("2,75", regle)).toBe("2.75");
    expect(lireSaisie(" 5.50 ", regle)).toBe("5.5");
    expect(lireSaisie("100", regle)).toBe("100");
    for (const faux of ["", "100,01", "-1", "2,755", "cinq"]) {
      expect(lireSaisie(faux, regle)).toBeNull();
    }
  });
  it("saisie d'un entier : espaces acceptés, hors limites refusé", () => {
    const regle = { nature: "entier", min: 1, max: 10_000 } as const;
    expect(lireSaisie("1 000", regle)).toBe("1000");
    for (const faux of ["", "0", "10001", "5,5"]) expect(lireSaisie(faux, regle)).toBeNull();
  });
  it("saisie d'une liste : triée et sans doublon, nombre hors limites refusé", () => {
    const regle = { nature: "liste_entiers", min: 2, max: 50 } as const;
    expect(lireSaisie("10, 2,5,2", regle)).toBe("2,5,10");
    expect(formaterValeur("2,5,10", "mains", "FCFA").replace(/\s/g, " ")).toBe("2, 5, 10 mains");
    for (const faux of ["", "1,5", "5,", "5;10"]) expect(lireSaisie(faux, regle)).toBeNull();
  });
  it("valeur avec son unité", () => {
    expect(formaterValeur("2.75", "%", "FCFA").replace(/\s/g, " ")).toBe("2,75 %");
    expect(formaterValeur("1000", "montant", "FCFA").replace(/\s/g, " ")).toBe("1 000 FCFA");
    expect(formaterValeur("1", "jours", "FCFA").replace(/\s/g, " ")).toBe("1 jour");
    expect(formaterValeur("1", "mois", "FCFA").replace(/\s/g, " ")).toBe("1 mois");
  });
  it("un paramètre inconnu du site reste visible dans « Autres »", () => {
    const groupes = grouperParametres([parametre({}), parametre({ cle: "nouveau", description: "Test" })]);
    expect(groupes.map((g) => g.titre)).toEqual(["Cotisation et projets", "Autres"]);
    expect(groupes[1]!.parametres[0]).toMatchObject({ titre: "nouveau", aide: "Test" });
  });
});
