import type { ReactNode } from "react";
import { Bouton } from "./Bouton";
import { Fenetre } from "./Fenetre";

/** Fenêtre de confirmation : explication, erreur éventuelle du serveur, deux boutons. */
export function Confirmation({
  titre,
  texteAction,
  danger = false,
  bloquee = false,
  enCours,
  erreur,
  surConfirmer,
  surFermer,
  children,
}: {
  titre: string;
  texteAction: string;
  danger?: boolean;
  bloquee?: boolean;
  enCours: boolean;
  erreur: Error | null;
  surConfirmer: () => void;
  surFermer: () => void;
  children: ReactNode;
}) {
  return (
    <Fenetre titre={titre} surFermer={surFermer} verrouillee={enCours}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          surConfirmer();
        }}
      >
        {children}
        {erreur && (
          <p className="message message-erreur" role="alert">
            {erreur.message}
          </p>
        )}
        <div className="fenetre-boutons">
          <Bouton onClick={surFermer} disabled={enCours}>
            Annuler
          </Bouton>
          <Bouton
            type="submit"
            variante={danger ? "danger" : "principal"}
            enCours={enCours}
            disabled={bloquee}
          >
            {texteAction}
          </Bouton>
        </div>
      </form>
    </Fenetre>
  );
}
