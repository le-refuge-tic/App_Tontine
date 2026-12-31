/** Formes des réponses du serveur utilisées par le site. */
export type StatutMembre = "actif" | "suspendu" | "cloture";
export type StatutTransaction = "en_attente" | "reussi" | "echoue" | "annule";
export type TypeTransaction = "depot" | "retrait";
export type StatutCycle = "a_venir" | "en_cours" | "termine";

/** Cycle d'un retrait de cotisation (champs utiles seulement). */
export interface CycleRetrait {
  id: number;
  numero: number;
  /** Jour « AAAA-MM-JJ ». */
  dateDebut: string;
  dateFin: string;
  statut: StatutCycle;
  /** Jour où un retrait a fermé le cycle avant sa fin, sinon null. */
  fermeLe: string | null;
}
export type NiveauScore =
  | "en_construction"
  | "indisponible"
  | "a_construire"
  | "correct"
  | "fiable"
  | "tres_fiable";
export type CritereScore = "regularite" | "cycles_boucles" | "retraits" | "anciennete" | "projets";
export type TypeAction =
  | "debloquer"
  | "reinitialiser_mot_de_passe"
  | "reinitialiser_code_retrait"
  | "changer_statut"
  | "supprimer"
  | "modifier_pays"
  | "creer_parametre"
  | "modifier_parametre"
  | "valider_kyc"
  | "refuser_kyc"
  | "consulter_photo_kyc"
  | "exporter";

/** Vérification d'identité (KYC). */
export type StatutKyc = "en_attente" | "verifie" | "refuse";
/** « a_faire » : aucun dossier envoyé. */
export type StatutKycMembre = "a_faire" | StatutKyc;
export type TypePieceIdentite = "carte_identite" | "passeport" | "permis_conduire" | "autre";
export type TypePhotoKyc = "recto" | "verso" | "selfie";

export interface EtatKyc {
  statut: StatutKycMembre;
  dossierId: number | null;
  motifRefus: string | null;
  soumisLe: string | null;
  decideLe: string | null;
}

export interface ResumeDossierKyc {
  id: number;
  statut: StatutKyc;
  nomComplet: string;
  typePiece: TypePieceIdentite;
  soumisLe: string;
  decideLe: string | null;
  membre: { id: number; nom: string; phone: string; codePays: string };
}

export interface DetailDossierKyc {
  dossier: {
    id: number;
    statut: StatutKyc;
    nomComplet: string;
    dateNaissance: string;
    adresse: string;
    typePiece: TypePieceIdentite;
    numeroPiece: string;
    motifRefus: string | null;
    soumisLe: string;
    decideLe: string | null;
    decidePar: { id: number; nom: string } | null;
    membre: Membre;
    pieces: { id: number; type: TypePhotoKyc; typeMime: string; taille: number }[];
  };
  historique: {
    id: number;
    statut: StatutKyc;
    soumisLe: string;
    decideLe: string | null;
    motifRefus: string | null;
  }[];
}

export interface PageResultat<T> {
  elements: T[];
  total: number;
  page: number;
  limite: number;
}

export interface Pays {
  code: string;
  nom: string;
  indicatif: string;
  longueurNumero: number;
  fuseau: string;
  symboleDevise: string;
  /** Ouvert aux inscriptions. */
  actif: boolean;
  moyensPaiement?: MoyenPaiement[];
  /** Hors comptes clôturés. Absent tant que le serveur n'est pas à jour. */
  nombreMembres?: number;
}

export interface MoyenPaiement {
  id: number;
  /** Code chez FedaPay (« mtn_open »). */
  code: string;
  libelle: string;
  /** Utilisable pour les dépôts. */
  collecte: boolean;
  /** Utilisable pour les retraits. */
  retrait: boolean;
  actif: boolean;
}

export interface Membre {
  id: number;
  nom: string;
  phone: string;
  role: "membre" | "admin";
  statut: StatutMembre;
  dateInscription: string;
  codePays: string;
}

/** Membre d'une liste. */
export interface MembreListe extends Membre {
  /** Cotisation, projets et groupes. Absents tant que le serveur n'est pas à jour. */
  solde?: number;
  kyc?: StatutKycMembre;
}

export interface TotalOperations {
  nombre: number;
  montant: number;
}

/** Totaux de toutes les transactions filtrées, pour une devise. */
export interface TotauxDevise {
  devise: string;
  symbole: string;
  depots: { reussis: TotalOperations; enAttente: TotalOperations };
  retraits: { reussis: TotalOperations; enAttente: TotalOperations };
}

export interface Transaction {
  id: number;
  type: TypeTransaction;
  montant: number;
  fraisFedapay: number;
  referenceUnique: string;
  idFedapay: string | null;
  statut: StatutTransaction;
  estRetraitTotal: boolean;
  montantRetenu: number;
  tauxRetenue: number | null;
  estAnticipe: boolean | null;
  dateOperation: string;
  membre?: Pick<Membre, "id" | "nom" | "phone" | "codePays">;
  epargne?: { id: number; nom: string } | null;
  /** Versement ou retrait d'une tontine de groupe. */
  groupe?: { id: number; nom: string } | null;
  moyenPaiement?: { id: number; libelle: string } | null;
  /** Retrait de cotisation : cycle choisi. Null pour les dépôts et les projets. */
  cycle?: CycleRetrait | null;
}

export interface TableauDeBord {
  membres: Partial<Record<StatutMembre, number>>;
  /** `groupe` : à retirer ; `groupeEnCours` : versé pour des tours pas encore clôturés. */
  soldes: { cotisation: number; epargne: number; bloque: number; groupe: number; groupeEnCours: number };
  caisseApplication: Record<string, number>;
  transactionsEnAttente: { nombre: number; montant: number };
}

/** Compteurs du bloc « À traiter ». */
export interface ATraiter {
  kyc: number;
  /** En attente depuis plus d'une heure. */
  retraitsLents: { nombre: number; montant: number };
  comptesBloques: number;
  groupesEnRetard: { nombre: number; montant: number };
}

interface TotauxActivite {
  depots: number;
  retraits: number;
  inscriptions: number;
}

/** 30 derniers jours, du plus ancien au plus récent. `precedent` : les 30 d'avant. */
export interface Activite {
  jours: (TotauxActivite & { jour: string })[];
  total: TotauxActivite;
  precedent: TotauxActivite;
}

export type TypeRevenu =
  | "fonds_caisse"
  | "penalite_cotisation"
  | "penalite"
  | "retenue_cotisation"
  | "retenue_epargne"
  | "interet"
  | "commission_groupe";

export interface Revenus {
  total: number;
  parType: Partial<Record<TypeRevenu, number>>;
  /** Du plus ancien au plus récent. `mois` = AAAA-MM. */
  parMois: { mois: string; total: number }[];
}

export interface LigneRevenu {
  id: number;
  type: TypeRevenu;
  montant: number;
  date: string;
  membre: Pick<Membre, "id" | "nom" | "codePays">;
}

export type RegleParametre =
  | { nature: "entier"; min: number; max: number }
  | { nature: "liste_entiers"; min: number; max: number }
  | { nature: "pourcentage" };

export interface Parametre {
  cle: string;
  valeur: string;
  description: string | null;
  /** Null : texte libre. */
  regle: RegleParametre | null;
  /** Aucun code ne lit ce paramètre : lecture seule. */
  sansEffet: boolean;
}

export interface Projet {
  id: number;
  nom: string;
  montant: number;
  objectifMontant: number;
  objectifAtteintLe: string | null;
  statut: "active" | "retiree" | "cloturee";
}

export interface FicheMembre {
  membre: Membre;
  portefeuille: {
    soldeCotisation: number;
    soldeEpargne: number;
    soldeBloque: number;
    soldeGroupe: number;
  } | null;
  cycleEnCours: {
    id: number;
    numero: number;
    miseBase: number;
    dateDebut: string;
    dateFin: string;
  } | null;
  avancementCycle: { joursPayes: number; joursTotal: number } | null;
  projets: Projet[];
  /** Absent tant que le serveur n'est pas à jour (il se déploie après le site). */
  groupes?: GroupeDuMembre[];
  kyc: EtatKyc;
  blocage: {
    tentativesConnexionEchouees: number;
    connexionBloqueeJusqua: string | null;
    tentativesCodeRetraitEchouees: number;
    codeRetraitBloqueJusqua: string | null;
    codeRetraitDefini: boolean;
  };
}

export interface ScoreMembre {
  actuel: {
    score: number | null;
    niveau: NiveauScore;
    criteres: { cle: CritereScore; points: number; maximum: number }[];
  };
  historique: { date: string; score: number | null; niveau: NiveauScore }[];
}

export interface ActionAdmin {
  id: number;
  action: TypeAction;
  entite: string | null;
  entiteId: string | null;
  details: Record<string, unknown> | null;
  dateAction: string;
  admin: { id: number; nom: string } | null;
  membreCible: { id: number; nom: string; phone: string } | null;
}

// ─── Tontines de groupe ─────────────────────────────────────────────────────

export type StatutGroupe = "en_formation" | "lance" | "annule" | "termine";

export interface GroupeDuMembre {
  id: number;
  nom: string;
  statut: StatutGroupe;
  nombreMains: number;
  estCreateur: boolean;
  /** Ce que le membre doit sur les tours déjà clôturés. */
  retards: number;
}

export interface ResumeGroupe {
  id: number;
  nom: string;
  statut: StatutGroupe;
  codePays: string;
  cotisation: number;
  nombreMains: number;
  mainsPrises: number;
  nombreMembres: number;
  createur: { id: number; nom: string };
  toursClotures: number;
  /** Jour « AAAA-MM-JJ » ; null avant le lancement ou à la fin. */
  prochainTour: string | null;
  retards: number;
  membresEnRetard: number;
}

export interface MembreGroupe {
  membreId: number;
  nom: string;
  statut: StatutMembre;
  nombreMains: number;
  estCreateur: boolean;
  ordreAccepte: boolean;
  retards: number;
  /** Ce qu'il peut retirer du groupe. */
  disponible: number;
  retraitEnAttente: number;
}

export interface TourGroupe {
  numero: number;
  date: string;
  membreId: number;
  nom: string;
  /** Null tant que le groupe n'est pas lancé. */
  argent: {
    statut: "ouvert" | "cloture";
    recu: number;
    commission: number;
    impayes: { membreId: number; nom: string; reste: number }[];
    /** Parts payées par le chef du groupe à la place d'un membre. */
    payesParAutrui: { membreId: number; nom: string; payePar: string }[];
  } | null;
}

export interface DetailGroupe {
  id: number;
  nom: string;
  statut: StatutGroupe;
  codePays: string;
  cotisation: number;
  nombreMains: number;
  mainsPrises: number;
  maxMainsParPersonne: number;
  cagnotte: number;
  tauxCommission: number;
  commissionParTour: number;
  rythme: "semaine" | "mois";
  modeOrdre: "tirage" | "choisi";
  dateDepart: string;
  dateDernierTour: string;
  createur: { id: number; nom: string };
  creeLe: string;
  lanceLe: string | null;
  annuleLe: string | null;
  termineLe: string | null;
  retards: number;
  membres: MembreGroupe[];
  /** Ordre proposé ou définitif ; null s'il n'existe pas encore. */
  tours: TourGroupe[] | null;
}
