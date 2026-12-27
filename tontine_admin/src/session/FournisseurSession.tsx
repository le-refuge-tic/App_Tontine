import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  definirJetonAcces,
  ecouterSessionPerdue,
  renouvelerSession,
  requete,
  requetePublique,
} from "../api/client";
import type { Membre } from "../api/types";
import { oublierPositions } from "../utils/positions";
import { ContexteSession, type EtatSession, type Session } from "./contexte";

/** Reprend la session grâce au cookie httpOnly (rechargement de la page). */
async function reprendre(): Promise<EtatSession> {
  try {
    if (!(await renouvelerSession())) return { etape: "deconnecte" };
    return { etape: "connecte", admin: await requete<Membre>("/auth/moi") };
  } catch {
    return { etape: "injoignable" };
  }
}

export function FournisseurSession({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [etat, setEtat] = useState<EtatSession>({ etape: "chargement" });

  useEffect(() => {
    ecouterSessionPerdue(() => {
      definirJetonAcces(null);
      cache.clear();
      oublierPositions();
      setEtat({ etape: "deconnecte", message: "Votre session est terminée. Reconnectez-vous." });
    });
    let actif = true;
    void reprendre().then((suivant) => {
      if (actif) setEtat(suivant);
    });
    return () => {
      actif = false;
    };
  }, [cache]);

  const connecter = useCallback<Session["connecter"]>(async (corps) => {
    const { accessToken, membre } = await requetePublique<{ accessToken: string; membre: Membre }>(
      "/admin/auth/connexion",
      { method: "POST", body: JSON.stringify(corps) },
    );
    definirJetonAcces(accessToken);
    setEtat({ etape: "connecte", admin: membre });
  }, []);

  // Le cookie n'est effaçable que par le serveur : s'il ne répond pas, l'erreur
  // remonte et l'admin reste connecté (il ne doit pas croire être sorti).
  const deconnecter = useCallback(async () => {
    await requetePublique("/admin/auth/deconnexion", { method: "POST" });
    definirJetonAcces(null);
    cache.clear();
    oublierPositions();
    setEtat({ etape: "deconnecte" });
  }, [cache]);

  const reessayer = useCallback(() => {
    setEtat({ etape: "chargement" });
    void reprendre().then(setEtat);
  }, []);

  const valeur = useMemo(
    () => ({ etat, connecter, deconnecter, reessayer }),
    [etat, connecter, deconnecter, reessayer],
  );
  return <ContexteSession value={valeur}>{children}</ContexteSession>;
}
