import { createContext, useContext } from "react";
import type { Membre } from "../api/types";

export type EtatSession =
  | { etape: "chargement" }
  | { etape: "injoignable" }
  | { etape: "deconnecte"; message?: string }
  | { etape: "connecte"; admin: Membre };

export interface Session {
  etat: EtatSession;
  connecter: (corps: { phone: string; password: string; codePays?: string }) => Promise<void>;
  deconnecter: () => Promise<void>;
  reessayer: () => void;
}

export const ContexteSession = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(ContexteSession);
  if (!session) throw new Error("useSession doit être utilisé dans FournisseurSession.");
  return session;
}
