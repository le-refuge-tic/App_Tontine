import { expect, it } from "vitest";
import { nomExport } from "./telechargement";

it("nomme le fichier avec la liste et le jour", () => {
  expect(nomExport("membres", new Date(2026, 0, 5))).toBe("membres-2026-01-05.csv");
});
