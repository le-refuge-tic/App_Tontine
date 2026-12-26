// Types des réponses de l'API, alignés sur les entités du backend NestJS.
// Les routes findAll du membre connecté renvoient les champs "plats" ci-dessous
// (les relations ne sont pas chargées par défaut côté serveur).

export type Regularite = "jour" | "semaine" | "mois";

/** Résultat de GET /rapport?mois=AAAA-MM&type=... */
export interface RapportMensuel {
  mois: string;
  ecritures: EcritureComptable[];
  totaux: {
    cotise: number;
    retire: number;
    fondsRetenu: number;
    /** Total épargné (dépôts d'épargne) sur le mois. */
    epargneDepose?: number;
    /** Total retiré d'épargne sur le mois. */
    epargneRetire?: number;
  };
}
export type StatutSouscription = "active" | "cloturee";
export type StatutCycle = "a_venir" | "en_cours" | "termine";
export type StatutJourCotisation = "a_payer" | "paye" | "perdu" | "rattrape";
export type TypeTransaction = "depot" | "retrait";
export type StatutTransaction = "en_attente" | "reussi" | "echoue" | "annule";
export type SensEcriture = "credit" | "debit";
export type TypeEcriture =
  | "cotisation"
  | "fonds_caisse"
  | "retrait"
  | "epargne"
  | "retrait_epargne"
  | "penalite"
  | "penalite_cotisation"
  | "retenue_cotisation"
  | "retenue_epargne"
  | "interet"
  | "gage_bloque"
  | "gage_libere"
  | "gage_preleve"
  | "pret_octroye"
  | "remboursement"
  | "cotisation_groupe"
  | "cagnotte_groupe"
  | "trop_percu_groupe"
  | "commission_groupe"
  | "dette_groupe"
  | "retrait_groupe";
export type TypeNotification =
  | "rappel_paiement"
  | "retrait_effectue"
  | "fin_cycle"
  | "depot_confirme"
  | "kyc_verifie"
  | "kyc_refuse";
export type Role = "membre" | "admin";
export type StatutMembre = "actif" | "suspendu" | "cloture";

/** Moyen de paiement d'un pays (GET /pays, GET /auth/moi). */
export interface MoyenPaiement {
  id: number;
  codePays: string;
  /** Fournisseur de paiement (ex. « fedapay »). */
  fournisseur: string;
  /** Code envoyé au fournisseur (ex. « mtn_open »). */
  code: string;
  /** Nom affiché (ex. « MTN Mobile Money »). */
  libelle: string;
  /** Sert aux dépôts. */
  collecte: boolean;
  /** Sert aux retraits. */
  retrait: boolean;
  actif: boolean;
  ordre: number;
}

/** Pays (GET /pays). Toute la configuration vient du serveur. */
export interface Pays {
  /** Code ISO (ex. « BJ »). */
  code: string;
  nom: string;
  /** Indicatif téléphonique sans « + » (ex. « 229 »). */
  indicatif: string;
  /** Nombre de chiffres du numéro local (sans l'indicatif). */
  longueurNumero: number;
  /** Fuseau horaire IANA (ex. « Africa/Porto-Novo »). */
  fuseau: string;
  /** Code de la devise (ex. « XOF »). */
  codeDevise: string;
  /** Symbole affiché (ex. « FCFA »). */
  symboleDevise: string;
  actif: boolean;
  moyensPaiement?: MoyenPaiement[];
}

export interface Membre {
  id: number;
  nom: string;
  phone: string;
  role: Role;
  statut: StatutMembre;
  dateInscription: string; // ISO UTC
  /** Pays du membre (code ISO), fixé à l'inscription. */
  codePays?: string;
  /** Pays et moyens de paiement actifs (renvoyé par GET /auth/moi). */
  pays?: Pays;
  /**
   * Textes légaux dont la version en cours n'est pas encore acceptée
   * (renvoyé par GET /auth/moi). Non vide → écran « accepter les conditions ».
   */
  documentsAAccepter?: TypeDocumentLegal[];
  /**
   * Le membre a-t-il un code de retrait (renvoyé par GET /auth/moi) ?
   * `false` → écran « définir le code » ; absent = pas encore su.
   */
  codeRetraitDefini?: boolean;
  /** État de la vérification d'identité (renvoyé par GET /auth/moi). */
  kyc?: EtatKyc;
}

// ── Vérification d'identité (KYC) ──────────────────────────────────────────

/** `a_faire` : aucun dossier envoyé ; sinon statut du dernier dossier. */
export type StatutKyc = "a_faire" | "en_attente" | "verifie" | "refuse";

export type TypePieceIdentite = "carte_identite" | "passeport" | "permis_conduire" | "autre";

export interface EtatKyc {
  statut: StatutKyc;
  dossierId: number | null;
  /** Motif du dernier refus (statut `refuse` seulement). */
  motifRefus: string | null;
  soumisLe: string | null; // ISO UTC
  decideLe: string | null; // ISO UTC
}

/** Plafond des retraits sans KYC vérifié (cumul sur `dureeJours` jours). */
export interface PlafondKyc {
  /** Vrai si le KYC est vérifié : aucun plafond. */
  sansPlafond: boolean;
  plafond: number;
  dureeJours: number;
  dejaRetire: number;
  resteSansKyc: number;
}

/** GET /kyc/moi et réponse de POST /kyc. */
export interface EtatKycComplet extends EtatKyc {
  plafond: PlafondKyc;
  /** Âge minimum pour envoyer un dossier (18). */
  ageMinimum: number;
}

/** Photo prise ou choisie sur le téléphone, prête à être envoyée. */
export interface PhotoKyc {
  uri: string;
  /** Type MIME (ex. image/jpeg). */
  type: string;
  nom: string;
}

/** Contenu de POST /kyc. `verso` est absent pour un passeport. */
export interface DossierKyc {
  nomComplet: string;
  /** AAAA-MM-JJ. */
  dateNaissance: string;
  adresse: string;
  typePiece: TypePieceIdentite;
  numeroPiece: string;
  recto: PhotoKyc;
  verso: PhotoKyc | null;
  selfie: PhotoKyc;
}

/** Corps de l'erreur 403 `KYC_REQUIS` (retrait au-delà du plafond). */
export interface ErreurKycRequis {
  code: "KYC_REQUIS";
  statutKyc: StatutKyc;
  plafond: number;
  dureeJours: number;
  dejaRetire: number;
  resteSansKyc: number;
}

/** Textes légaux à accepter pour utiliser l'application. */
export type TypeDocumentLegal = "cgu" | "confidentialite";

/**
 * Texte légal en vigueur (GET /documents-legaux). Format de `contenu` :
 * « ## Titre » = intertitre, « - texte » = élément de liste, autres lignes =
 * paragraphes (séparés par une ligne vide).
 */
export interface DocumentLegal {
  type: TypeDocumentLegal;
  version: string;
  titre: string;
  contenu: string;
}

/** Versions des textes légaux acceptées par le membre. */
export interface VersionsAcceptees {
  versionCgu: string;
  versionConfidentialite: string;
}

/** Règles de saisie de la mise (GET /souscriptions/regles). */
export interface ReglesMise {
  miseMinimale: number;
}

export interface Souscription {
  id: number;
  miseBase: number;
  regularite: Regularite;
  prochaineMiseBase: number | null;
  prochaineRegularite: Regularite | null;
  dateDemarrage: string; // AAAA-MM-JJ
  statut: StatutSouscription;
}

export interface Cycle {
  id: number;
  numero: number;
  miseBase: number;
  regularite: Regularite;
  dateDebut: string; // AAAA-MM-JJ
  dateFin: string;
  fondsCaisseRetenu: number;
  statut: StatutCycle;
}

export interface CycleAvecJours extends Cycle {
  jours: JourCotisation[];
  /** Vrai si les 31 jours sont payés : retrait sans pénalité. */
  estBoucle: boolean;
  /** Jours avant la fin où rappeler « nouveau cycle ? » (paramètres du serveur). */
  joursRappel: number[];
}

/** Cycle déjà lancé qui commence plus tard (GET /cycles/prochain). */
export interface ProchainCycle {
  id: number;
  numero: number;
  miseBase: number;
  dateDebut: string; // AAAA-MM-JJ
  dateFin: string;
  statut: StatutCycle;
}

export interface JourCotisation {
  id: number;
  numeroJour: number;
  datePrevue: string; // AAAA-MM-JJ
  coefficient: number;
  montantDu: number;
  montantPaye: number;
  statut: StatutJourCotisation;
}

export interface Portefeuille {
  id: number;
  soldeCotisation: number;
  soldeEpargne: number;
  soldeBloque: number;
}

/** Vue agrégée renvoyée par GET /portefeuilles/moi (calculs côté serveur). */
export interface PortefeuilleVue {
  soldeCotisation: number;
  soldeEpargne: number;
  soldeBloque: number;
  fondsCaisseRetenu: number;
  retirable: number;
}

export interface Transaction {
  id: number;
  type: TypeTransaction;
  montant: number;
  fraisFedapay: number;
  referenceUnique: string;
  idFedapay: string | null;
  statut: StatutTransaction;
  dateOperation: string; // ISO UTC
}

export interface EcritureComptable {
  id: number;
  type: TypeEcriture;
  montant: number;
  sens: SensEcriture;
  description: string;
  date: string; // ISO UTC
  /** Nom du projet d'épargne si l'écriture est liée à une épargne. Null sinon. */
  projetNom?: string | null;
}

export interface Notification {
  id: number;
  type: TypeNotification;
  message: string;
  lue: boolean;
  date: string; // ISO UTC
  /** Groupe concerné : toucher la notification l'ouvre. Null sinon. */
  groupeId: number | null;
}

// ── Épargne / Projet ──────────────────────────────────────────────────────

export type StatutEpargne = "active" | "retiree" | "cloturee";

/** Aperçu indicatif renvoyé par le serveur dans chaque EpargneVue. */
export interface ApercuEpargne {
  penaliteSiRetraitMaintenant: number;
  tauxApplicable: number;
  netEstime: number;
  /** Vrai si l'objectif est atteint (objectifAtteintLe non null ou montant ≥ objectif). */
  objectifAtteint: boolean;
  /** Montant restant à épargner pour atteindre l'objectif (0 si déjà atteint). */
  resteAAtteindre: number;
}

/** Aperçu d'un retrait de projet, renvoyé par GET /epargnes/:id/apercu-retrait. */
export interface ApercuRetraitEpargne {
  /** Montant demandé (le solde entier si retrait total). */
  montant: number;
  /** Taux en pourcentage (ex. 2.75), à afficher via formaterTaux. */
  tauxApplicable: number;
  objectifAtteint: boolean;
  /** Pénalité (objectif non atteint) ou frais de retenue (objectif atteint). */
  retenue: number;
  frais: number;
  netEstime: number;
  /** Faux si la retenue et les frais absorbent tout le montant. */
  estRealisable: boolean;
}

/** Aperçu d'un retrait de cotisation, renvoyé par GET /retraits/apercu. */
export interface ApercuRetraitCotisation {
  cycleId: number;
  montant: number;
  /** Taux en pourcentage (ex. 5), à afficher via formaterTaux. 0 aujourd'hui. */
  tauxApplicable: number;
  /** Vrai si le membre vide son cycle en cours avant de l'avoir bouclé. */
  estAnticipe: boolean;
  /** Vrai si ce retrait fermera le cycle (cycle encore en cours). */
  fermeLeCycle: boolean;
  retenue: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

/** Cycle où il reste de l'argent, renvoyé par GET /retraits/cycles (plus récent d'abord). */
export interface CycleRetirable {
  cycleId: number;
  numero: number;
  dateDebut: string;
  dateFin: string;
  statut: "en_cours" | "termine";
  estBoucle: boolean;
  /** Faux : cycle en cours pas encore bouclé, seul « Tout retirer » est permis. */
  retraitPartielPermis: boolean;
  /** Vrai si un retrait fermera ce cycle (encore en cours). */
  fermeraLeCycle: boolean;
  /** Fonds de caisse prélevé sur ce cycle (gardé par l'application). */
  fondsCaisse: number;
  disponible: number;
}

/** Demande de retrait de projet : un montant OU tout le solde. */
export type DemandeRetraitEpargne = { montant: number } | { total: true };

/** Demande de retrait de cotisation : le cycle choisi, puis un montant OU tout son argent. */
export type DemandeRetraitCotisation = { cycleId: number } & DemandeRetraitEpargne;

/** Vue d'une épargne (projet) telle que renvoyée par GET /epargnes et GET /epargnes/:id. */
export interface EpargneVue {
  id: number;
  montant: number;
  /** Toujours null pour les nouveaux projets. Ne plus afficher. */
  dateEcheance: string | null;
  statut: StatutEpargne;
  nom: string;
  /** Montant cible (FCFA, > 0). Obligatoire depuis le prompt M2b. */
  objectifMontant: number;
  /**
   * Date à laquelle l'objectif a été atteint pour la première fois.
   * Null tant que l'objectif n'est pas atteint.
   */
  objectifAtteintLe: string | null; // ISO UTC
  /** Progression vers l'objectif (0–100). Fourni par le serveur. */
  progressionPourcent: number;
  apercu: ApercuEpargne;
}

/**
 * Paiement direct d'un dépôt : la demande arrive sur le téléphone du membre,
 * sans page web. Absent : page de paiement, comme avant.
 */
export interface ChoixPaiement {
  moyenPaiementId: number;
  /** Numéro qui paie (chiffres locaux), pas forcément celui du compte. */
  telephonePaiement: string;
}

/**
 * Ce qui accompagne toute demande de dépôt. `cleIdempotence` : la même demande
 * renvoyée avec la même clé redonne le même dépôt, jamais un deuxième.
 */
export type PaiementDemande = Partial<ChoixPaiement> & { cleIdempotence: string };

/** Résultat de POST /epargnes. */
export interface ResultatCreationEpargne {
  epargne: EpargneVue;
  transaction: Transaction;
  urlPaiement: string | null;
}

/** Résultat de POST /epargnes/:id/depots. */
export interface ResultatDepotEpargne {
  transaction: Transaction;
  urlPaiement: string | null;
}

export interface PaireJetons {
  accessToken: string;
  refreshToken: string;
}

export interface ResultatAuth extends PaireJetons {
  membre: Membre;
}

/**
 * Vue agrégée du portefeuille affichée sur l'accueil. Désormais fournie
 * directement par GET /portefeuilles/moi ; `retirable` est toujours un number.
 */
export interface TableauDeBord {
  soldeCotisation: number;
  soldeEpargne: number;
  soldeBloque: number;
  fondsCaisseRetenu: number;
  retirable: number;
}

/** Niveau du score de fiabilité (GET /membres/moi/score). */
export type NiveauScore =
  | "en_construction"
  | "indisponible"
  | "a_construire"
  | "correct"
  | "fiable"
  | "tres_fiable";

export type CleCritereScore = "regularite" | "cycles_boucles" | "retraits" | "anciennete" | "projets";

/** Score de fiabilité actuel du membre, calculé par le serveur. */
export interface ScoreFiabilite {
  /** 0 à 100, null si en construction ou indisponible. */
  score: number | null;
  niveau: NiveauScore;
  /** `aGagner` : points encore à gagner, ramenés sur 100. */
  criteres: { cle: CleCritereScore; points: number; maximum: number; aGagner: number }[];
  /** Score à partir duquel chaque niveau est atteint. */
  seuils: { correct: number; fiable: number; tresFiable: number };
  /** Null au niveau le plus haut, ou sans score. */
  prochainNiveau: { niveau: NiveauScore; pointsManquants: number } | null;
  /** Jours payés d'affilée jusqu'à aujourd'hui. */
  serieJours: number;
  /** Score si le cycle (en cours ou prochain) est entièrement payé. */
  scorePossible: number | null;
  /** Cycle du membre : décide de l'action proposée. */
  etatCycle: "aucun" | "a_venir" | "a_payer" | "boucle";
}

// ── Tontine de groupe ──────────────────────────────────────────────────────

export type StatutGroupe = "en_formation" | "lance" | "annule" | "termine";
export type RythmeGroupe = "semaine" | "mois";
/** `tirage` : au sort par le serveur ; `choisi` : rangé par le créateur, accepté par tous. */
export type ModeOrdreGroupe = "tirage" | "choisi";

export interface ReglementGroupe {
  version: string;
  lignes: string[];
}

/** GET /groupes/regles — limites en vigueur, aucune n'est écrite dans l'app. */
export interface ReglesGroupes {
  tailles: { nombreMains: number; maxMainsParPersonne: number; cotisationMaximale: number }[];
  cotisationMinimale: number;
  delaiDepartMaxJours: number;
  reglement: ReglementGroupe;
}

/** Corps de POST /groupes/apercu. */
export interface NouveauGroupe {
  nom: string;
  nombreMains: number;
  cotisation: number;
  mesMains: number;
  rythme: RythmeGroupe;
  modeOrdre: ModeOrdreGroupe;
  dateDepart: string; // AAAA-MM-JJ
}

export interface ApercuGroupe {
  cagnotte: number;
  tauxCommission: number;
  commissionParTour: number;
  monVersementParTour: number;
  dateDepart: string;
  dateDernierTour: string;
}

export interface ResumeGroupe {
  id: number;
  nom: string;
  statut: StatutGroupe;
  cotisation: number;
  nombreMains: number;
  mainsPrises: number;
  mainsRestantes: number;
  maxMainsParPersonne: number;
  cagnotte: number;
  tauxCommission: number;
  commissionParTour: number;
  rythme: RythmeGroupe;
  modeOrdre: ModeOrdreGroupe;
  dateDepart: string; // AAAA-MM-JJ
  dateDernierTour: string; // AAAA-MM-JJ
  createur: { id: number; nom: string };
}

export interface MonGroupe extends ResumeGroupe {
  estCreateur: boolean;
  mesMains: number;
  monVersementParTour: number;
}

export interface InvitationGroupe extends ResumeGroupe {
  niveauCreateur: NiveauScore;
  /** Vide si le groupe est complet. */
  choixMains: { nombreMains: number; versementParTour: number }[];
  dejaMembre: boolean;
  reglement: ReglementGroupe;
}

export interface MembreGroupe {
  membreId: number;
  nom: string;
  nombreMains: number;
  estCreateur: boolean;
  ordreAccepte: boolean;
  /** Titre de fiabilité : jamais les points. */
  niveau: NiveauScore;
}

export interface TourGroupe {
  numero: number;
  date: string; // AAAA-MM-JJ
  membreId: number;
  nom: string;
  /** Null tant que le groupe n'est pas lancé. */
  argent: {
    statut: "ouvert" | "cloture";
    recu: number;
    commission: number;
    impayes: { membreId: number; nom: string; reste: number }[];
    payesParAutrui: { membreId: number; nom: string; payePar: string }[];
  } | null;
}

/** Tour où il reste à payer. */
export interface VersementAFaire {
  numero: number;
  date: string; // AAAA-MM-JJ
  reste: number;
  enRetard: boolean;
  /** Un paiement est en cours pour ce tour. */
  enAttente: boolean;
}

/** GET /groupes/a-faire — groupes qui attendent quelque chose de moi (accueil). */
export interface GroupeAFaire {
  groupeId: number;
  nom: string;
  disponible: number;
  mesRetards: number;
  /** Prochain tour à payer, s'il est proche. */
  prochain: VersementAFaire | null;
}

/** Tours à payer, pour moi ou (chef du groupe) pour un autre membre. */
export interface ChoixTours {
  tours: number[];
  pourMembreId?: number;
}

/** POST /groupes/:id/apercu-versement. */
export interface ApercuVersementGroupe {
  montant: number;
  frais: number;
  total: number;
}

/** GET /groupes/:id/apercu-retrait. */
export interface ApercuRetraitGroupe {
  disponible: number;
  montant: number;
  frais: number;
  netEstime: number;
  estRealisable: boolean;
}

export interface DetailGroupe extends MonGroupe {
  /** Seulement pour le créateur, avant le lancement. */
  codeInvitation: string | null;
  membres: MembreGroupe[];
  /** Ordre proposé ou définitif ; null s'il n'existe pas encore. */
  tours: TourGroupe[] | null;
  /** Ce qui empêche de lancer ; null si tout est prêt. */
  blocageLancement: string | null;
  argent: {
    disponible: number;
    retraitEnAttente: number;
    mesRetards: number;
    mesVersements: VersementAFaire[];
    /** Ce que le chef peut payer pour les autres ; null pour les autres membres. */
    aPayerPourAutrui: { membreId: number; versements: VersementAFaire[] }[] | null;
  } | null;
}
