// Palette de l'application (mode clair uniquement pour l'instant,
// structurée pour ajouter un mode sombre plus tard).

export const couleurs = {
  /** Fond général de l'écran. */
  fond: "#FAF8F3",
  /** Surface des cartes. */
  surface: "#FFFFFF",
  /** Bordure très discrète. */
  bordure: "#ECE8DE",

  /** Texte principal. */
  textePrimaire: "#14211B",
  /** Texte secondaire. */
  texteSecondaire: "#66726B",

  /** Primaire : émeraude (actions, retirable). */
  primaire: "#0E7C5A",
  /** Primaire foncé (fonds de cartes héro, dégradés). */
  primaireFonce: "#083D2E",
  /** Primaire très clair (fonds doux, rattrapé). */
  primaireTresClair: "#E6F4EE",

  /** Or : accent, fonds de caisse retenu, éléments "retenus". */
  or: "#E9A93A",
  /** Or clair (fonds doux doré). */
  orClair: "#FBF1DA",

  /** Succès. */
  succes: "#1F9D6B",
  /** Avertissement. */
  avertissement: "#E8A33D",
  /** Danger. */
  danger: "#D64545",
  /** Gris "perdu" (jours non payés, éléments inactifs). */
  grisPerdu: "#B9BDB6",
  /** Blanc pur (texte et icônes sur fonds colorés). */
  blanc: "#FFFFFF",
  /** Texte secondaire posé sur un fond foncé (carte héro, solde). */
  texteSurFonce: "rgba(255,255,255,0.78)",
  /** Texte presque blanc sur fond foncé (mentions importantes). */
  texteSurFonceFort: "rgba(255,255,255,0.9)",
  /** Voile clair sur fond foncé (rail de progression, puces). */
  voileSurFonce: "rgba(255,255,255,0.22)",
  /** Bordure claire sur fond foncé (bouton contour). */
  bordureSurFonce: "rgba(255,255,255,0.65)",
  /** Voile derrière une feuille basse (primaire foncé translucide). */
  voileModal: "rgba(8, 28, 22, 0.42)",
} as const;

export type Couleurs = typeof couleurs;
