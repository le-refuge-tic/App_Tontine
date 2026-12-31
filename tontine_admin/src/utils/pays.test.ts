import { expect, it } from "vitest";
import type { MoyenPaiement, Pays } from "../api/types";
import { consequencesMoyen, consequencesPays } from "./pays";

const moyen = (id: number, autres: Partial<MoyenPaiement> = {}): MoyenPaiement => ({
  id,
  code: `m${id}`,
  libelle: `M${id}`,
  collecte: true,
  retrait: true,
  actif: true,
  ...autres,
});
const pays = (moyens: MoyenPaiement[], autres: Partial<Pays> = {}): Pays => ({
  code: "BJ",
  nom: "Bénin",
  indicatif: "229",
  longueurNumero: 10,
  fuseau: "Africa/Porto-Novo",
  symboleDevise: "FCFA",
  actif: true,
  nombreMembres: 42,
  moyensPaiement: moyens,
  ...autres,
});

it("fermer un pays : les membres actuels gardent l'accès à leur argent", () => {
  expect(consequencesPays(pays([])).join(" ")).toContain("toujours se connecter, déposer et retirer");
  expect(consequencesPays(pays([], { nombreMembres: 0 }))).toHaveLength(1);
});

it("couper un moyen : dit combien de membres, au singulier aussi", () => {
  const m = moyen(1);
  expect(consequencesMoyen(pays([m, moyen(2)]), m, "retrait")[0]).toBe(
    "Les 42 membres (Bénin) ne pourront plus retirer par ce moyen.",
  );
  expect(consequencesMoyen(pays([m], { nombreMembres: 1 }), m, "retrait")[0]).toBe(
    "Le seul membre (Bénin) ne pourra plus retirer par ce moyen.",
  );
});

it("prévient quand le dernier moyen de dépôt est coupé, et seulement là", () => {
  const m = moyen(1);
  const prevenu = (moyens: MoyenPaiement[], reglage: "actif" | "collecte" | "retrait") =>
    consequencesMoyen(pays(moyens), m, reglage).some((l) => l.includes("dernier moyen de dépôt"));
  expect(prevenu([m, moyen(2, { actif: false })], "collecte")).toBe(true);
  expect(prevenu([m], "actif")).toBe(true);
  expect(prevenu([m], "retrait")).toBe(false);
  expect(prevenu([m, moyen(2)], "collecte")).toBe(false);
});

it("activer : rappelle le code à vérifier chez FedaPay", () => {
  const m = moyen(1, { retrait: false });
  expect(consequencesMoyen(pays([m]), m, "retrait").join(" ")).toContain("« m1 »");
});
