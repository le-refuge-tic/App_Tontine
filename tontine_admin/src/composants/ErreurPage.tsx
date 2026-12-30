import { Component, type ReactNode } from "react";
import { Bouton } from "./Bouton";
import { Carte } from "./Elements";

/**
 * Page impossible à ouvrir : le plus souvent, le site a été mis à jour et
 * l'ancien fichier n'existe plus. Le menu reste utilisable.
 */
export class ErreurPage extends Component<{ children: ReactNode }, { erreur: boolean }> {
  state = { erreur: false };

  static getDerivedStateFromError() {
    return { erreur: true };
  }

  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <Carte>
        <div className="etat" role="alert">
          <p>Cette page n'a pas pu s'ouvrir. Le site a peut-être été mis à jour.</p>
          <Bouton variante="secondaire" onClick={() => window.location.reload()}>
            Recharger la page
          </Bouton>
        </div>
      </Carte>
    );
  }
}
