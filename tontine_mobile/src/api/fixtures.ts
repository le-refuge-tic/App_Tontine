import { DELAI_DEMO_MS } from "@/constants/app";
import { calculerDateFinCycle } from "@/utils/dates";
import type {
  ApercuRetraitCotisation,
  CycleRetirable,
  ApercuRetraitEpargne,
  CycleAvecJours,
  DocumentLegal,
  EcritureComptable,
  EtatKycComplet,
  EpargneVue,
  JourCotisation,
  ProchainCycle,
  Membre,
  MoyenPaiement,
  ReglesMise,
  ScoreFiabilite,
  Notification,
  Pays,
  Portefeuille,
  Souscription,
  StatutJourCotisation,
  StatutTransaction,
  TableauDeBord,
  Transaction,
} from "./types";

/** Attend un court instant en mode démo pour laisser apparaître les squelettes. */
export function delaiDemo(ms: number = DELAI_DEMO_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

// ── Membre : Koffi Adjovi ──────────────────────────────────────────────────
// ── Pays (copie des données de la migration PlusieursPays) ────────────────
function moyenDemo(
  id: number,
  codePays: string,
  code: string,
  libelle: string,
  retrait: boolean,
  ordre: number,
): MoyenPaiement {
  return { id, codePays, fournisseur: "fedapay", code, libelle, collecte: true, retrait, actif: true, ordre };
}

export const paysDemo: Pays[] = [
  {
    code: "BJ",
    nom: "Bénin",
    indicatif: "229",
    longueurNumero: 10,
    fuseau: "Africa/Porto-Novo",
    codeDevise: "XOF",
    symboleDevise: "FCFA",
    actif: true,
    moyensPaiement: [
      moyenDemo(1, "BJ", "mtn_open", "MTN Mobile Money", true, 1),
      moyenDemo(2, "BJ", "moov", "Moov Money", true, 2),
      moyenDemo(3, "BJ", "sbin", "Celtiis Cash", true, 3),
    ],
  },
  {
    code: "CI",
    nom: "Côte d'Ivoire",
    indicatif: "225",
    longueurNumero: 10,
    fuseau: "Africa/Abidjan",
    codeDevise: "XOF",
    symboleDevise: "FCFA",
    actif: true,
    moyensPaiement: [moyenDemo(4, "CI", "mtn_ci", "MTN Mobile Money", true, 1)],
  },
  {
    code: "TG",
    nom: "Togo",
    indicatif: "228",
    longueurNumero: 8,
    fuseau: "Africa/Lome",
    codeDevise: "XOF",
    symboleDevise: "FCFA",
    actif: true,
    moyensPaiement: [
      moyenDemo(5, "TG", "togocel", "Mixx By Yas", true, 1),
      moyenDemo(6, "TG", "moov_tg", "Moov Money", false, 2),
    ],
  },
];

export const membreDemo: Membre = {
  id: 1,
  nom: "Koffi Adjovi",
  phone: "2290197000000",
  role: "membre",
  statut: "actif",
  dateInscription: "2025-09-03T08:15:00Z",
  codePays: "BJ",
  pays: paysDemo[0],
  codeRetraitDefini: true,
  kyc: { statut: "a_faire", dossierId: null, motifRefus: null, soumisLe: null, decideLe: null },
};

// ── Vérification d'identité (GET /kyc/moi) ─────────────────────────────────
// Démo : « à faire » au départ, « en attente » après l'envoi (api/kyc.ts).
export const kycDemo: EtatKycComplet = {
  statut: "a_faire",
  dossierId: null,
  motifRefus: null,
  soumisLe: null,
  decideLe: null,
  plafond: { sansPlafond: false, plafond: 100000, dureeJours: 30, dejaRetire: 15000, resteSansKyc: 85000 },
  ageMinimum: 18,
};

// ── Règles de la mise (GET /souscriptions/regles) ──────────────────────────
export const reglesMiseDemo: ReglesMise = { miseMinimale: 500 };

// ── Textes légaux (GET /documents-legaux) : textes courts de démonstration ──
export const documentsLegauxDemo: DocumentLegal[] = [
  {
    type: "cgu",
    version: "1",
    titre: "Conditions générales d'utilisation",
    contenu: [
      "Texte de démonstration. Les vraies conditions viennent du serveur.",
      "",
      "## Article 1 — Objet",
      "",
      "L'application permet d'épargner par cotisation journalière et de financer des projets.",
      "",
      "## Article 2 — Engagements",
      "",
      "- Un seul compte par personne.",
      "- Le mot de passe et le code de retrait sont personnels.",
    ].join("\n"),
  },
  {
    type: "confidentialite",
    version: "1",
    titre: "Politique de confidentialité",
    contenu: [
      "Texte de démonstration. La vraie politique vient du serveur.",
      "",
      "## Quelles données ?",
      "",
      "- Nom, numéro de téléphone, pays.",
      "- Opérations : dépôts, retraits, projets.",
    ].join("\n"),
  },
];

// ── Souscription active : 500 F / jour ─────────────────────────────────────
export const souscriptionDemo: Souscription = {
  id: 1,
  miseBase: 500,
  regularite: "jour",
  prochaineMiseBase: null,
  prochaineRegularite: null,
  dateDemarrage: "2026-11-01",
  statut: "active",
};

// ── Carnnet du mois : 30 jours pour novembre (30 j), un jour doublé (×2) ────
export function fabriquerJoursDemo(): JourCotisation[] {
  const jours: JourCotisation[] = [];
  for (let n = 1; n <= 30; n++) {
    const datePrevue = `2026-11-${pad2(n)}`;
    let statut: StatutJourCotisation = "a_payer";
    let coefficient = 1;
    let montantPaye = 0;

    if (n === 1) {
      statut = "paye";
      montantPaye = 500;
    } else if (n === 2) {
      statut = "paye";
      coefficient = 2; // jour doublé
      montantPaye = 1000;
    }
    // n de 3 à 11 : en retard, encore payables jusqu'à la fin du cycle.
    // n === 12 : aujourd'hui (à payer). n >= 13 : à venir (paiement en avance).

    jours.push({
      id: n,
      numeroJour: n,
      datePrevue,
      coefficient,
      montantDu: coefficient * 500,
      montantPaye,
      statut,
    });
  }
  return jours;
}

// ── Cycle en cours : novembre 2026 ─────────────────────────────────────────
export const cycleDemo: CycleAvecJours = {
  id: 1,
  numero: 1,
  miseBase: 500,
  regularite: "jour",
  dateDebut: "2026-11-01",
  dateFin: "2026-11-30",
  fondsCaisseRetenu: 500,
  statut: "en_cours",
  jours: fabriquerJoursDemo(),
  estBoucle: false,
  joursRappel: [5, 2],
};

// ── Portefeuille ──────────────────────────────────────────────────────────
// 1 000 cotisés (jour 1 + jour 2), dont 500 de fonds de caisse gardés par
// l'application : soldeCotisation = 500.
export const portefeuilleDemo: Portefeuille = {
  id: 1,
  soldeCotisation: 500,
  soldeEpargne: 0,
  soldeBloque: 0,
};

export const tableauDeBordDemo: TableauDeBord = {
  soldeCotisation: 500,
  soldeEpargne: 0,
  soldeBloque: 0,
  fondsCaisseRetenu: 500,
  retirable: 500,
};

// ── Écritures comptables (dernières opérations + rapport) ──────────────────
// Mise de base : 500 F.
// 1er novembre (1er dépôt du cycle) : 500 F déposés.
//   → écriture cotisation +500 F
//   → écriture fonds_caisse −500 F (retenu une seule fois, = 1 mise de base)
//   → solde cotisé net du jour 1 : 0 F (tout est retenu)
// 2 novembre (2ème dépôt, jour ×2, coefficient 2) : 1 000 F déposés.
//   → écriture cotisation +1 000 F (aucune retenue sur les dépôts suivants)
// Résultat : soldeCotisation = 1 000, fondsCaisseRetenu = 500, retirable = 1 000.
export const ecrituresDemo: EcritureComptable[] = [
  {
    id: 101,
    type: "cotisation",
    montant: 500,
    sens: "credit",
    description: "Cotisation — 1er novembre",
    date: "2026-11-01T07:32:00Z",
  },
  {
    id: 102,
    type: "fonds_caisse",
    montant: 500,
    sens: "debit",
    description: "Fonds de caisse retenu — 1er novembre (1 mise de base)",
    date: "2026-11-01T07:32:01Z",
  },
  {
    id: 103,
    type: "cotisation",
    montant: 1000,
    sens: "credit",
    description: "Cotisation — 2 novembre (jour ×2)",
    date: "2026-11-02T07:28:00Z",
  },
  {
    id: 104,
    type: "epargne",
    montant: 25000,
    sens: "credit",
    description: "Dépôt épargne — 3 novembre",
    date: "2026-11-03T09:10:00Z",
    projetNom: "Achat moto",
  },
];

// ── Notifications ──────────────────────────────────────────────────────────
export const notificationsDemo: Notification[] = [
  {
    id: 1,
    type: "rappel_paiement",
    message: "N'oubliez pas votre cotisation d'aujourd'hui (12 nov).",
    lue: false,
    date: "2026-11-12T05:30:00Z",
  },
  {
    id: 2,
    type: "rappel_paiement",
    message: "Vous avez 9 jours de cotisation en retard dans ce cycle. Payez-les avant la fin du cycle.",
    lue: false,
    date: "2026-11-10T18:00:00Z",
  },
  {
    id: 3,
    type: "retrait_effectue",
    message: "Votre retrait de 5 000 FCFA a été envoyé sur MTN Mobile Money.",
    lue: true,
    date: "2026-11-05T10:00:00Z",
  },
];

// ── Transactions (démo) ────────────────────────────────────────────────────
// Magasin d'état simple pour simuler la transition en_attente -> reussi.
const etatsTransactions = new Map<
  number,
  { tentatives: number; montant: number; type: "depot" | "retrait"; annulee?: boolean }
>();

function fabriqueTransaction(
  id: number,
  montant: number,
  type: "depot" | "retrait",
  statut: StatutTransaction,
): Transaction {
  return {
    id,
    type,
    montant,
    fraisFedapay: 0,
    referenceUnique: `DEMO-${id}`,
    idFedapay: null,
    statut,
    dateOperation: new Date().toISOString(),
  };
}

/** Enregistre une transaction démo en attente et renvoie son état initial. */
export function enregistrerTransactionDemo(
  id: number,
  montant: number,
  type: "depot" | "retrait",
): Transaction {
  etatsTransactions.set(id, { tentatives: 0, montant, type });
  return fabriqueTransaction(id, montant, type, "en_attente");
}

/** Annule une transaction démo encore en attente ; renvoie son état réel. */
export function annulerTransactionDemo(id: number): Transaction | null {
  const etat = etatsTransactions.get(id);
  if (!etat) return null;
  if (etat.tentatives < 2) etat.annulee = true;
  return fabriqueTransaction(id, etat.montant, etat.type, etat.annulee ? "annule" : "reussi");
}

/** Renvoie le prochain état de la transaction démo (en_attente puis reussi). */
export function prochaineTransactionDemo(id: number): Transaction | null {
  const etat = etatsTransactions.get(id);
  if (!etat) return null;
  if (etat.annulee) return fabriqueTransaction(id, etat.montant, etat.type, "annule");
  etat.tentatives += 1;
  etatsTransactions.set(id, etat);
  return fabriqueTransaction(id, etat.montant, etat.type, etat.tentatives >= 2 ? "reussi" : "en_attente");
}

// ── Score de fiabilité (démo) ─────────────────────────────────────────────
export const scoreDemo: ScoreFiabilite = {
  score: 72,
  niveau: "fiable",
  criteres: [
    { cle: "regularite", points: 41.9, maximum: 50 },
    { cle: "cycles_boucles", points: 10, maximum: 20 },
    { cle: "retraits", points: 10, maximum: 15 },
    { cle: "anciennete", points: 4, maximum: 10 },
    { cle: "projets", points: 5, maximum: 5 },
  ],
};

// ── Prochain cycle (démo) ─────────────────────────────────────────────────
let _prochainCycleDemo: ProchainCycle | null = null;

export function prochainCycleDemo(): ProchainCycle | null {
  return _prochainCycleDemo;
}

/** Simule POST /cycles/nouveau : le cycle commence après celui de démo. */
export function lancerCycleDemo(dateDebut: string, miseBase: number): ProchainCycle {
  _prochainCycleDemo = {
    id: 2,
    numero: 2,
    miseBase,
    dateDebut,
    dateFin: calculerDateFinCycle(dateDebut),
    statut: "a_venir",
  };
  return _prochainCycleDemo;
}

// ── Épargnes / Projets (démo) ─────────────────────────────────────────────
// Taux du mode démo : ils jouent le rôle de ParametreSysteme côté serveur
// (`retenue_epargne_echeance`, `penalite_epargne_anticipee`), en pourcentage.
// Seul endroit où ces taux existent côté mobile.
export const tauxDemo = {
  retenueEcheance: 2.75,
  penaliteAnticipee: 5,
  /** Cotisation, cycle fini : aucune retenue (`retenue_retrait_cotisation` = 0). */
  retenueCotisationATerme: 0,
  /** Cotisation, cycle en cours vidé : aucune pénalité depuis le 17/12/2026. */
  penaliteCotisation: 0,
} as const;

// Magasin mutable pour simuler création, dépôt, modification.
let _prochainIdEpargne = 3;

const _epargnesMap = new Map<number, EpargneVue>([
  [
    1,
    {
      id: 1,
      nom: "Achat moto",
      montant: 25000,
      dateEcheance: null,
      statut: "active",
      objectifMontant: 100000,
      objectifAtteintLe: null,
      progressionPourcent: 25,
      apercu: {
        penaliteSiRetraitMaintenant: 1250,
        tauxApplicable: tauxDemo.penaliteAnticipee,
        netEstime: 23750,
        objectifAtteint: false,
        resteAAtteindre: 75000,
      },
    },
  ],
  [
    2,
    {
      id: 2,
      nom: "Fête de fin d'année",
      montant: 50000,
      dateEcheance: null,
      statut: "active",
      objectifMontant: 50000,
      objectifAtteintLe: "2026-11-03T09:10:00Z",
      progressionPourcent: 100,
      apercu: {
        penaliteSiRetraitMaintenant: 1375,
        tauxApplicable: tauxDemo.retenueEcheance,
        netEstime: 48625,
        objectifAtteint: true,
        resteAAtteindre: 0,
      },
    },
  ],
]);

export function epargnesDemoListe(): EpargneVue[] {
  return Array.from(_epargnesMap.values());
}

export function epargnesDemoMap(): Map<number, EpargneVue> {
  return _epargnesMap;
}

export function prochainIdEpargneDemo(): number {
  return _prochainIdEpargne++;
}

/**
 * Simule le calcul du serveur (`calculerRetraitEpargne` côté backend) pour le
 * mode démo uniquement : retenue arrondie au supérieur, pas de frais de retrait.
 */
export function apercuRetraitDemo(
  e: EpargneVue,
  montant: number,
): ApercuRetraitEpargne {
  const objectifAtteint = e.objectifAtteintLe !== null || e.montant >= e.objectifMontant;
  const tauxApplicable = objectifAtteint
    ? tauxDemo.retenueEcheance
    : tauxDemo.penaliteAnticipee;
  const retenue = Math.ceil((montant * tauxApplicable) / 100);
  const net = montant - retenue;
  return {
    montant,
    tauxApplicable,
    objectifAtteint,
    retenue,
    frais: 0,
    netEstime: Math.max(0, net),
    estRealisable: net > 0,
  };
}

/** Applique un retrait démo au magasin (solde, progression, aperçu, statut). */
export function appliquerRetraitDemo(id: number, montant: number): void {
  const e = _epargnesMap.get(id);
  if (!e) return;
  const solde = Math.max(0, e.montant - montant);
  const apercuTotal = solde > 0 ? apercuRetraitDemo({ ...e, montant: solde }, solde) : null;
  _epargnesMap.set(id, {
    ...e,
    montant: solde,
    statut: solde === 0 ? "retiree" : e.statut,
    progressionPourcent: Math.min(100, Math.floor((solde * 100) / e.objectifMontant)),
    apercu: {
      ...e.apercu,
      penaliteSiRetraitMaintenant: apercuTotal?.retenue ?? 0,
      netEstime: apercuTotal?.netEstime ?? 0,
      resteAAtteindre: Math.max(0, e.objectifMontant - solde),
    },
  });
}

/**
 * Simule GET /retraits/cycles en mode démo : seul le cycle en cours a de
 * l'argent (1 000 cotisés, 500 de fonds de caisse gardés par l'application).
 */
export function cyclesRetirablesDemo(): CycleRetirable[] {
  return [
    {
      cycleId: cycleDemo.id,
      numero: cycleDemo.numero,
      dateDebut: cycleDemo.dateDebut,
      dateFin: cycleDemo.dateFin,
      statut: "en_cours",
      estBoucle: cycleDemo.estBoucle,
      retraitPartielPermis: cycleDemo.estBoucle,
      fermeraLeCycle: true,
      fondsCaisse: cycleDemo.fondsCaisseRetenu,
      disponible: tableauDeBordDemo.retirable ?? 0,
    },
  ];
}

/**
 * Simule GET /retraits/apercu en mode démo, pas de frais. Pénalité seulement
 * si le cycle en cours est vidé avant d'être bouclé (taux de démo).
 */
export function apercuRetraitCotisationDemo(cycle: CycleRetirable, montant: number): ApercuRetraitCotisation {
  const estAnticipe = !cycle.retraitPartielPermis;
  const tauxApplicable = estAnticipe ? tauxDemo.penaliteCotisation : tauxDemo.retenueCotisationATerme;
  const retenue = Math.ceil((montant * tauxApplicable) / 100);
  const net = montant - retenue;
  return {
    cycleId: cycle.cycleId,
    montant,
    tauxApplicable,
    estAnticipe,
    fermeLeCycle: cycle.fermeraLeCycle,
    retenue,
    frais: 0,
    netEstime: Math.max(0, net),
    estRealisable: net > 0,
  };
}
