// Palette de l'application (mode clair uniquement pour l'instant,
// structurée pour ajouter un mode sombre plus tard).
//
// Règle 90 / 10 : bleu nuit + blanc cassé partout, orange (`decision`) réservé
// à l'action principale d'un écran, au jour d'aujourd'hui et aux choix actifs.
// Sur l'orange, toujours du texte blanc (`texteSurDecision`, contraste 4,5).
// Ne pas éclaircir cet orange : le blanc n'y serait plus assez lisible.
// Sur l'orange très clair (`decisionClair`) : `textePrimaire`, jamais le blanc.

export const couleurs = {
  /** Fond général de l'écran (blanc cassé). */
  fond: "#F5F7FA",
  /** Surface des cartes. */
  surface: "#FFFFFF",
  /** Bordure très discrète (cartes, séparateurs). */
  bordure: "#E3E8EF",
  /** Bordure plus marquée (champs de saisie, boutons secondaires). */
  bordureForte: "#C5CFDC",

  /** Texte principal (bleu nuit). */
  textePrimaire: "#10213F",
  /** Texte secondaire. */
  texteSecondaire: "#5B6B82",
  /** Texte d'exemple dans un champ vide, icônes inactives, jours à venir. */
  texteInactif: "#637187",

  /** Bleu nuit : titres, icônes, liens, jours payés, onglet actif. */
  primaire: "#10213F",
  /** Bleu nuit plus clair (fin du dégradé des zones foncées). */
  primaireDoux: "#1D3763",
  /** Bleu moyen : 2e part d'une répartition (fonds de caisse). */
  primaireMoyen: "#7F95B8",
  /** Bleu très clair (fonds doux, ronds d'icône). */
  primaireTresClair: "#E9EEF6",

  /** Orange : action principale, aujourd'hui, choix actif. Rien d'autre. */
  decision: "#D14711",
  /** Orange très clair (fond d'un choix actif ou de l'échéance du jour). */
  decisionClair: "#FFEDE5",
  /** Texte et icônes posés sur l'orange. */
  texteSurDecision: "#FFFFFF",

  /** Succès. */
  succes: "#14784F",
  /** Succès clair (fond doux). */
  succesClair: "#E3F4EC",
  /** Avertissement, pénalité (jaune foncé, lisible en texte). */
  avertissement: "#8A5C00",
  /** Avertissement clair (fond doux). */
  avertissementClair: "#FBF3DC",
  /** Danger (rouge tirant vers le rose, pour ne pas être confondu avec l'orange). */
  danger: "#AD1A3A",
  /** Danger clair (fond doux). */
  dangerClair: "#FBEAEA",

  /** Jour manqué (passé, non payé) : fond gris plein. */
  manque: "#D0D7E1",
  /** Texte posé sur le gris d'un jour manqué. */
  texteManque: "#44526A",

  /**
   * Niveaux du score (écran « Mon score » et sa carte d'accueil seulement) :
   * fonds des badges, toujours avec une icône `primaire`. Aucun orange.
   */
  niveauDepart: "#C9D6EA",
  niveauEnRoute: "#8FE3B5",
  niveauRegulier: "#FF9FB4",
  niveauFiable: "#8CC8FF",
  niveauChampion: "#FFD564",
  /**
   * Fond de la carte du score sur l'accueil : un dégradé par niveau, assez foncé
   * pour du texte blanc (contraste 4,5 au moins). Rien d'autre.
   */
  fondDepart: ["#10213F", "#1D3763"],
  fondEnRoute: ["#0B4A37", "#167A57"],
  fondRegulier: ["#6E1A3F", "#A83463"],
  fondFiable: ["#173F8A", "#2A69C0"],
  fondChampion: ["#573C00", "#8C6200"],

  /** Blanc pur (texte et icônes sur fonds colorés). */
  blanc: "#FFFFFF",
  /** Texte secondaire posé sur un fond foncé. */
  texteSurFonce: "rgba(255,255,255,0.78)",
  /** Texte presque blanc sur fond foncé (mentions importantes). */
  texteSurFonceFort: "rgba(255,255,255,0.9)",
  /** Voile clair sur fond foncé (rail de progression, puces). */
  voileSurFonce: "rgba(255,255,255,0.18)",
  /** Bordure claire sur fond foncé (bouton contour). */
  bordureSurFonce: "rgba(255,255,255,0.5)",
  /** Reflet de verre : bords invisibles de la lumière, et trait secondaire. */
  refletNul: "rgba(255,255,255,0)",
  refletDoux: "rgba(255,255,255,0.6)",
  /** Voile derrière une feuille basse (bleu nuit translucide). */
  voileModal: "rgba(16, 33, 63, 0.5)",
} as const;

export type Couleurs = typeof couleurs;
