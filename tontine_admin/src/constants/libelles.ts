import type {
  CritereScore,
  NiveauScore,
  StatutMembre,
  StatutTransaction,
  TypeAction,
  TypeTransaction,
} from "../api/types";

export const NOM_APP = "My Cash";

export const STATUTS_MEMBRE: Record<StatutMembre, string> = {
  actif: "Actif",
  suspendu: "Suspendu",
  cloture: "Clôturé",
};

export const STATUTS_TRANSACTION: Record<StatutTransaction, string> = {
  en_attente: "En attente",
  reussi: "Réussie",
  echoue: "Échouée",
  annule: "Annulée",
};

export const TYPES_TRANSACTION: Record<TypeTransaction, string> = {
  depot: "Dépôt",
  retrait: "Retrait",
};

export const STATUTS_PROJET = { active: "En cours", retiree: "Retiré", cloturee: "Clôturé" } as const;

export const SOURCES_CAISSE: Record<string, string> = {
  fonds_caisse: "Fonds de caisse",
  penalite: "Pénalités",
  retenue_epargne: "Retenues sur les projets",
  retenue_cotisation: "Retenues sur les cotisations",
  interet: "Intérêts",
};

export const NIVEAUX_SCORE: Record<NiveauScore, string> = {
  en_construction: "En construction",
  indisponible: "Indisponible",
  a_construire: "À construire",
  correct: "Correct",
  fiable: "Fiable",
  tres_fiable: "Très fiable",
};

export const CRITERES_SCORE: Record<CritereScore, string> = {
  regularite: "Régularité des paiements",
  cycles_boucles: "Cycles bouclés",
  retraits: "Retraits sans pénalité",
  anciennete: "Ancienneté",
  projets: "Projets réussis",
};

export const ACTIONS: Record<TypeAction, string> = {
  debloquer: "Compte débloqué",
  reinitialiser_mot_de_passe: "Mot de passe réinitialisé",
  reinitialiser_code_retrait: "Code de retrait effacé",
  changer_statut: "Statut du compte changé",
  supprimer: "Élément supprimé",
  modifier_pays: "Pays ou moyen de paiement modifié",
  creer_parametre: "Paramètre créé",
  modifier_parametre: "Paramètre modifié",
};
