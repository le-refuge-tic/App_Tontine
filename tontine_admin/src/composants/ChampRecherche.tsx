import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { enSaisie, fenetreOuverte } from "../utils/raccourcis";

const DELAI_RECHERCHE_MS = 150;

/**
 * Recherche lancée pendant la frappe (courte pause) ; la précédente est annulée.
 * `valeur` : recherche en cours. La touche « / » place le curseur ici.
 */
export function ChampRecherche({
  nom,
  indication,
  valeur,
  surRecherche,
}: {
  nom: string;
  indication: string;
  valeur: string;
  surRecherche: (texte: string) => void;
}) {
  const champ = useRef<HTMLInputElement>(null);
  const [texte, setTexte] = useState(valeur);
  const [envoye, setEnvoye] = useState(valeur);
  const [recue, setRecue] = useState(valeur);

  // Recherche changée ailleurs (menu, retour du navigateur) : le champ la suit.
  // Si elle vient d'ici, on n'y touche pas : la frappe a pu continuer.
  if (valeur !== recue) {
    setRecue(valeur);
    if (valeur !== envoye) {
      setTexte(valeur);
      setEnvoye(valeur);
    }
  }

  useEffect(() => {
    if (texte === envoye) return;
    const minuteur = setTimeout(() => {
      setEnvoye(texte);
      surRecherche(texte);
    }, DELAI_RECHERCHE_MS);
    return () => clearTimeout(minuteur);
  }, [texte, envoye, surRecherche]);

  useEffect(() => {
    const auClavier = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || enSaisie() || fenetreOuverte()) return;
      e.preventDefault();
      champ.current?.focus();
      champ.current?.select();
    };
    window.addEventListener("keydown", auClavier);
    return () => window.removeEventListener("keydown", auClavier);
  }, []);

  return (
    <label className="champ-recherche" data-infobulle="Rechercher ici : touche /">
      <Search size={18} aria-hidden />
      <input
        ref={champ}
        type="search"
        placeholder={indication}
        aria-label={nom}
        aria-keyshortcuts="/"
        maxLength={100}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
      />
      <kbd aria-hidden>/</kbd>
    </label>
  );
}
