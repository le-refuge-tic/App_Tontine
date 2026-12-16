import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  definirJetonAcces,
  ecouterSessionPerdue,
  ErreurApi,
  parametres,
  renouvelerSession,
  requete,
} from "./client";

const json = (statut: number, corps: unknown) => new Response(JSON.stringify(corps), { status: statut });

describe("client", () => {
  const faux = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  beforeEach(() => {
    faux.mockReset();
    vi.stubGlobal("fetch", faux);
    definirJetonAcces("perime");
    ecouterSessionPerdue(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it("jeton expiré : un seul renouvellement pour plusieurs requêtes, puis rejoue", async () => {
    faux.mockImplementation(async (url, init) => {
      if (url.endsWith("/rafraichir")) return json(200, { accessToken: "neuf" });
      const jeton = new Headers(init?.headers).get("Authorization");
      return jeton === "Bearer neuf" ? json(200, { ok: true }) : json(401, {});
    });
    const resultats = await Promise.all([requete("/a"), requete("/b"), requete("/c")]);
    expect(resultats).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(faux.mock.calls.filter(([url]) => url.endsWith("/rafraichir"))).toHaveLength(1);
  });

  it("session fermée : prévient l'application", async () => {
    const perdue = vi.fn();
    ecouterSessionPerdue(perdue);
    faux.mockImplementation(async () => json(401, {}));
    await expect(requete("/a")).rejects.toMatchObject({ statut: 401 });
    expect(perdue).toHaveBeenCalledOnce();
  });

  it("serveur injoignable pendant le renouvellement : erreur, pas une déconnexion", async () => {
    faux.mockRejectedValue(new TypeError("réseau"));
    await expect(renouvelerSession()).rejects.toBeInstanceOf(ErreurApi);
  });

  it("affiche le message du serveur, même en liste", async () => {
    faux.mockImplementation(async () => json(400, { message: ["Un.", "Deux."] }));
    await expect(requete("/a")).rejects.toThrow("Un. Deux.");
  });

  it("parametres : retire les valeurs vides", () => {
    expect(parametres({ page: 1, statut: "", du: undefined })).toBe("?page=1");
    expect(parametres({})).toBe("");
  });
});
