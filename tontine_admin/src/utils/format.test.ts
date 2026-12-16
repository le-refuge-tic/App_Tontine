import { describe, expect, it } from "vitest";
import type { Pays } from "../api/types";
import { formaterDate, formaterMontant, formaterTelephone, initiales, symboleCommun } from "./format";

const pays = (p: Partial<Pays>): Pays => ({
  code: "BJ",
  nom: "Bénin",
  indicatif: "229",
  longueurNumero: 10,
  fuseau: "Africa/Porto-Novo",
  symboleDevise: "FCFA",
  actif: true,
  ...p,
});

describe("format", () => {
  it("montant avec le symbole du pays", () => {
    expect(formaterMontant(12500, "FCFA").replace(/\s/g, " ")).toBe("12 500 FCFA");
  });
  it("téléphone avec l'indicatif, ou tel quel si le pays est inconnu", () => {
    expect(formaterTelephone("2290197000000", pays({}))).toBe("+229 01 97 00 00 00");
    expect(formaterTelephone("2290197000000")).toBe("2290197000000");
  });
  it("symbole commun seulement si les pays actifs ont la même devise", () => {
    expect(symboleCommun([pays({}), pays({ code: "CI" })])).toBe("FCFA");
    expect(symboleCommun([pays({}), pays({ code: "GH", symboleDevise: "GH₵" })])).toBe("");
    expect(symboleCommun([pays({}), pays({ symboleDevise: "X", actif: false })])).toBe("FCFA");
  });
  it("un jour seul n'est jamais décalé ; une heure suit le fuseau du pays", () => {
    expect(formaterDate("2026-12-15", "America/New_York")).toBe("15 déc. 2026");
    expect(formaterDate("2026-12-15T23:30:00Z", "Africa/Porto-Novo")).toBe("16 déc. 2026");
  });
  it("initiales", () => {
    expect(initiales("Koffi Jean Mensah")).toBe("KM");
    expect(initiales("Awa")).toBe("A");
  });
});
