import { describe, expect, it } from "vitest";
import { hautAxe } from "./echelle";

describe("hautAxe", () => {
  it("prend la valeur ronde juste au-dessus", () => {
    expect([1, 3, 500, 501, 12_000, 25_000, 60_000].map(hautAxe)).toEqual([
      1, 5, 500, 1000, 20_000, 25_000, 100_000,
    ]);
  });
  it("vaut 0 sans donnée", () => expect(hautAxe(0)).toBe(0));
});
