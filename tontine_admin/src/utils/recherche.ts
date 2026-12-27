import type { Onglet } from "../constants/navigation";

/** Numéro tapé avec des espaces ou « +229 » : chiffres seulement. Sinon, le nom. */
export const nettoyerRecherche = (texte: string) =>
  /^[\d\s+.-]+$/.test(texte) ? texte.replace(/\D/g, "") : texte.trim();

/** « Vérif » et « verif » se valent. */
const simplifier = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Pages dont un mot commence par le texte tapé. Rien de tapé : toutes. */
export function trouverPages(onglets: Onglet[], texte: string): Onglet[] {
  const cherche = simplifier(texte);
  return onglets.filter((o) => ` ${simplifier(`${o.titre} ${o.mots}`)}`.includes(` ${cherche}`));
}
