/** « ⌘ K » sur Mac, « Ctrl K » ailleurs. */
export const RACCOURCI_RECHERCHE = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘ K" : "Ctrl K";

/** Une fenêtre (confirmation, mot de passe temporaire…) est ouverte : pas de raccourci. */
export const fenetreOuverte = () => document.querySelector("dialog[open]") !== null;

/** L'admin est en train d'écrire : une touche seule est du texte, pas un raccourci. */
export const enSaisie = () => document.activeElement?.matches("input, select, textarea") ?? false;
