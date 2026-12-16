import { describe, expect, it } from "vitest";
import { bornesPeriode } from "./periodes";

describe("périodes", () => {
  it("mois en cours, mois dernier et année, en janvier d'une année bissextile", () => {
    const jour = new Date(2028, 0, 31);
    expect(bornesPeriode("mois", jour)).toEqual({ du: "2028-01-01", au: "2028-01-31" });
    expect(bornesPeriode("mois-dernier", jour)).toEqual({ du: "2027-12-01", au: "2027-12-31" });
    expect(bornesPeriode("annee", jour)).toEqual({ du: "2028-01-01", au: "2028-12-31" });
    expect(bornesPeriode("mois", new Date(2028, 1, 10)).au).toBe("2028-02-29");
  });
});
