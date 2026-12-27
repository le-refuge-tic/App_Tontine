import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ONGLETS } from "../constants/navigation";
import { adresseListe, hauteurNotee, noterPosition, oublierPositions } from "./positions";
import { nettoyerRecherche, trouverPages } from "./recherche";

const pages = (texte: string) => trouverPages(ONGLETS, texte).map((o) => o.vers);

it("trouve une page sans accent, par le début d'un mot ou un autre nom", () => {
  expect(pages("verif")).toEqual(["/verifications"]);
  expect(pages("KYC")).toEqual(["/verifications"]);
  expect(pages("bord")).toEqual(["/"]);
  expect(pages("embres")).toEqual([]);
  expect(pages("")).toHaveLength(ONGLETS.length);
});

it("garde les chiffres d'un numéro et le texte d'un nom", () => {
  expect(nettoyerRecherche("+229 01 97")).toBe("2290197");
  expect(nettoyerRecherche(" Awa 2 ")).toBe("Awa 2");
});

beforeEach(() => {
  const donnees = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (c: string) => donnees.get(c) ?? null,
    setItem: (c: string, v: string) => donnees.set(c, v),
    removeItem: (c: string) => donnees.delete(c),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("retient les filtres et le défilement de chaque liste, puis les oublie", () => {
  noterPosition("/membres", { filtres: "?statut=actif&page=2" });
  noterPosition("/membres", { haut: 640 });
  expect(adresseListe("/membres")).toBe("/membres?statut=actif&page=2");
  expect(hauteurNotee("/membres")).toBe(640);
  expect(adresseListe("/groupes")).toBe("/groupes");
  oublierPositions();
  expect(adresseListe("/membres")).toBe("/membres");
});

it("reste utilisable si le navigateur refuse le stockage", () => {
  const refus = () => {
    throw new Error("refusé");
  };
  vi.stubGlobal("sessionStorage", { getItem: refus, setItem: refus, removeItem: refus });
  noterPosition("/membres", { haut: 10 });
  oublierPositions();
  expect(adresseListe("/membres")).toBe("/membres");
});
