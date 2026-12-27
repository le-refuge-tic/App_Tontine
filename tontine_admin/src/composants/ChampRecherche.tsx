import { Search } from "lucide-react";
import { useEffect, useState } from "react";

const DELAI_RECHERCHE_MS = 350;

/** Recherche lancée une fois la frappe terminée. `valeur` : recherche en cours. */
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
  const [texte, setTexte] = useState(valeur);

  useEffect(() => {
    if (texte === valeur) return;
    const minuteur = setTimeout(() => surRecherche(texte), DELAI_RECHERCHE_MS);
    return () => clearTimeout(minuteur);
  }, [texte, valeur, surRecherche]);

  return (
    <label className="champ-recherche">
      <Search size={18} aria-hidden />
      <input
        type="search"
        placeholder={indication}
        aria-label={nom}
        maxLength={100}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
      />
    </label>
  );
}
