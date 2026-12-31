import type {
  StatutKycMembre,
  TypePhotoKyc,
  TypePieceIdentite,
  CritereScore,
  NiveauScore,
  StatutCycle,
  StatutGroupe,
  StatutMembre,
  StatutTransaction,
  TypeAction,
  TypeRevenu,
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

/** Choix du filtre : « lent » n'est pas un statut, mais un cas de « en attente ». */
export const FILTRES_STATUT_TRANSACTION = {
  ...STATUTS_TRANSACTION,
  lent: "En attente depuis plus d'1 h",
};

export const TRIS_MEMBRES = {
  date: "Plus récents d'abord",
  nom: "Nom, de A à Z",
  solde: "Plus gros solde d'abord",
};

export const TYPES_TRANSACTION: Record<TypeTransaction, string> = {
  depot: "Dépôt",
  retrait: "Retrait",
};

export const STATUTS_CYCLE: Record<StatutCycle, string> = {
  a_venir: "à venir",
  en_cours: "en cours",
  termine: "terminé",
};

export const STATUTS_GROUPE: Record<StatutGroupe, string> = {
  en_formation: "En formation",
  lance: "Lancé",
  termine: "Terminé",
  annule: "Annulé",
};

export const RYTHMES_GROUPE = { semaine: "Chaque semaine", mois: "Chaque mois" } as const;

export const ORDRES_GROUPE = {
  tirage: "Tirage au sort",
  choisi: "Choisi par le chef du groupe",
} as const;

export const STATUTS_PROJET = { active: "En cours", retiree: "Retiré", cloturee: "Clôturé" } as const;

export const SOURCES_CAISSE: Record<string, string> = {
  fonds_caisse: "Fonds de caisse",
  penalite: "Pénalités",
  retenue_epargne: "Retenues sur les projets",
  retenue_cotisation: "Retenues sur les cotisations",
  interet: "Intérêts",
  commission_groupe: "Commissions des groupes",
};

export const TYPES_REVENU: Record<TypeRevenu, string> = {
  fonds_caisse: "Fonds de caisse",
  penalite_cotisation: "Pénalités sur les cotisations",
  penalite: "Pénalités sur les projets",
  retenue_cotisation: "Retenues sur les cotisations",
  retenue_epargne: "Retenues sur les projets",
  interet: "Intérêts",
  commission_groupe: "Commissions des groupes",
};

type Unite = "montant" | "%" | "jours" | "mains" | "mois" | "minutes" | "points" | "essais" | "fois";
interface LibelleParametre {
  cle: string;
  titre: string;
  aide: string;
  /** « montant » : symbole de la devise. */
  unite: Unite;
}

/** Paramètres par groupe, dans l'ordre d'affichage. Une clé absente va dans « Autres ». */
export const GROUPES_PARAMETRES: { titre: string; parametres: LibelleParametre[] }[] = [
  {
    titre: "Cotisation et projets",
    parametres: [
      { cle: "mise_minimale", titre: "Mise minimale", aide: "Plus petite mise qu'un membre peut choisir.", unite: "montant" },
      { cle: "epargne_minimale", titre: "Dépôt minimal sur un projet", aide: "Plus petit dépôt accepté sur un projet.", unite: "montant" },
      { cle: "jours_par_mois", titre: "Jours de cotisation par cycle", aide: "Fixé dans l'application.", unite: "jours" },
    ],
  },
  {
    titre: "Pénalités et retenues",
    parametres: [
      { cle: "penalite_retrait_cotisation", titre: "Pénalité sur une cotisation", aide: "Retrait sur un cycle dont les 31 jours ne sont pas tous payés.", unite: "%" },
      { cle: "retenue_retrait_cotisation", titre: "Retenue sur une cotisation", aide: "Retrait sur un cycle entièrement payé.", unite: "%" },
      { cle: "penalite_epargne_anticipee", titre: "Pénalité sur un projet", aide: "Retrait avant d'avoir atteint l'objectif.", unite: "%" },
      { cle: "retenue_epargne_echeance", titre: "Retenue sur un projet", aide: "Retrait une fois l'objectif atteint.", unite: "%" },
    ],
  },
  {
    titre: "Frais facturés aux membres par l'application",
    parametres: [
      { cle: "pourcentage_frais_fedapay", titre: "Frais ajoutés à un dépôt", aide: "S'ajoutent au montant payé par le membre.", unite: "%" },
      { cle: "pourcentage_frais_retrait", titre: "Frais déduits d'un retrait", aide: "Se déduisent du montant reçu par le membre.", unite: "%" },
    ],
  },
  {
    titre: "Vérification d'identité (KYC)",
    parametres: [
      { cle: "plafond_retrait_sans_kyc", titre: "Plafond sans vérification", aide: "Total des retraits (cotisation, projets et groupes) permis sur la durée ci-dessous à un membre dont l'identité n'est pas vérifiée.", unite: "montant" },
      { cle: "duree_plafond_retrait_sans_kyc_jours", titre: "Durée du plafond", aide: "Les retraits plus anciens ne comptent plus.", unite: "jours" },
    ],
  },
  {
    titre: "Tontine de groupe",
    parametres: [
      { cle: "groupe_tailles", titre: "Tailles permises", aide: "Nombre de mains d'un groupe. Les groupes existants ne changent pas.", unite: "mains" },
      { cle: "groupe_cotisation_minimale", titre: "Cotisation minimale", aide: "Par main et par tour.", unite: "montant" },
      { cle: "groupe_cagnotte_maximale", titre: "Cagnotte maximale", aide: "Somme versée à un tour. FedaPay limite un versement à 1 000 000.", unite: "montant" },
      { cle: "groupe_part_mains_par_personne", titre: "Part maximale par personne", aide: "Part des mains d'un groupe qu'une même personne peut prendre.", unite: "%" },
      { cle: "groupe_commission", titre: "Commission sur la cagnotte", aide: "Prise une fois par tour, sur la cagnotte complète. Les groupes existants ne changent pas.", unite: "%" },
    ],
  },
  {
    titre: "Rappels de fin de cycle",
    parametres: [
      { cle: "rappel_fin_cycle_1", titre: "Premier rappel", aide: "Nombre de jours avant la fin du cycle.", unite: "jours" },
      { cle: "rappel_fin_cycle_2", titre: "Second rappel", aide: "Nombre de jours avant la fin du cycle.", unite: "jours" },
    ],
  },
  {
    titre: "Score de fiabilité",
    parametres: [
      { cle: "score_periode_mois", titre: "Période prise en compte", aide: "Les mois plus anciens ne comptent plus.", unite: "mois" },
      { cle: "score_poids_regularite", titre: "Poids de la régularité", aide: "Jours payés par rapport aux jours dus.", unite: "points" },
      { cle: "score_poids_cycles_boucles", titre: "Poids des cycles bouclés", aide: "Cycles dont les 31 jours sont payés.", unite: "points" },
      { cle: "score_poids_retraits", titre: "Poids des retraits", aide: "Points gardés si aucun retrait n'est pénalisé.", unite: "points" },
      { cle: "score_points_par_retrait_penalise", titre: "Points perdus par retrait pénalisé", aide: "Retirés du poids des retraits.", unite: "points" },
      { cle: "score_poids_anciennete", titre: "Poids de l'ancienneté", aide: "Un point par mois, jusqu'à ce maximum.", unite: "points" },
      { cle: "score_poids_projets", titre: "Poids des projets", aide: "Au moins un objectif atteint.", unite: "points" },
      { cle: "score_seuil_correct", titre: "Niveau « Correct »", aide: "À partir de ce score.", unite: "points" },
      { cle: "score_seuil_fiable", titre: "Niveau « Fiable »", aide: "À partir de ce score.", unite: "points" },
      { cle: "score_seuil_tres_fiable", titre: "Niveau « Très fiable »", aide: "À partir de ce score.", unite: "points" },
    ],
  },
  {
    titre: "Sécurité",
    parametres: [
      { cle: "max_tentatives_connexion", titre: "Essais de connexion", aide: "Nombre d'essais ratés avant blocage.", unite: "essais" },
      { cle: "duree_blocage_connexion_minutes", titre: "Blocage de la connexion", aide: "Durée après trop d'essais.", unite: "minutes" },
      { cle: "max_tentatives_code_retrait", titre: "Essais du code de retrait", aide: "Nombre d'essais ratés avant blocage.", unite: "essais" },
      { cle: "duree_blocage_code_retrait_minutes", titre: "Blocage du code de retrait", aide: "Durée après trop d'essais.", unite: "minutes" },
    ],
  },
  {
    titre: "Prêts",
    parametres: [
      { cle: "mois_regularite_pret", titre: "Régularité demandée", aide: "Les prêts ne sont pas encore disponibles.", unite: "mois" },
      { cle: "multiplicateur_pret", titre: "Multiplicateur du plafond", aide: "Les prêts ne sont pas encore disponibles.", unite: "fois" },
    ],
  },
];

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
  valider_kyc: "Identité validée",
  refuser_kyc: "Identité refusée",
  consulter_photo_kyc: "Photo d'identité consultée",
  exporter: "Liste exportée",
};

/** Réglages d'un moyen de paiement (`collecte` : dépôts). */
export const REGLAGES_MOYEN = { actif: "Actif", collecte: "Dépôts", retrait: "Retraits" } as const;

export const STATUTS_KYC: Record<StatutKycMembre, string> = {
  a_faire: "Pas faite",
  en_attente: "À vérifier",
  verifie: "Vérifiée",
  refuse: "Refusée",
};

export const TYPES_PIECE: Record<TypePieceIdentite, string> = {
  carte_identite: "Carte d'identité",
  passeport: "Passeport",
  permis_conduire: "Permis de conduire",
  autre: "Autre pièce",
};

export const PHOTOS_KYC: Record<TypePhotoKyc, string> = {
  recto: "Recto de la pièce",
  verso: "Verso de la pièce",
  selfie: "Selfie",
};
