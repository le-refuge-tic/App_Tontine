/**
 * Ce que FedaPay doit savoir du pays du membre. L'entité `Pays` convient
 * telle quelle (mêmes noms de champs).
 */
export interface PaysFedapay {
  /** Code ISO du pays (ex. « BJ »), envoyé comme `country`. */
  code: string;
  /** Indicatif (ex. « 229 »), retiré du numéro stocké. */
  indicatif: string;
  /** Code ISO de la devise (ex. « XOF »). */
  codeDevise: string;
}

/**
 * Paramètres de création d'un payout FedaPay (virement sortant vers Mobile Money).
 */
export interface CreerPayoutParams {
  montant: number;
  description: string;
  /** Référence marchand unique (merchant_reference). */
  referenceUnique: string;
  /**
   * Code FedaPay du moyen de paiement choisi (`mode`, ex. « mtn_open »).
   * Absent : FedaPay détecte l'opérateur à partir du numéro.
   */
  mode?: string;
  client: {
    /** Nom complet du membre (prénom + nom). */
    nom: string;
    /** Numéro de téléphone complet du membre (indicatif + numéro local). */
    phone: string;
    /** Pays du membre : code pays, indicatif et devise envoyés à FedaPay. */
    pays: PaysFedapay;
  };
}

export interface ResultatCreerPayout {
  /** Identifiant numérique FedaPay Payout converti en chaîne. */
  idFedapayPayout: string;
  /** Statut FedaPay au moment de la création (ex. 'pending'). */
  statut: string;
}

export interface PayoutFedapay {
  idFedapayPayout: string;
  /** 'pending' | 'started' | 'processing' | 'sent' | 'failed' */
  statut: string;
  /** Frais réels FedaPay (devise du pays). */
  fees: number;
  /** Montant réellement transféré (devise du pays). */
  amountTransferred: number;
  /** Raison donnée par FedaPay (code et message), null si aucune. */
  erreur: string | null;
}

/**
 * Paramètres de création d'une transaction FedaPay.
 */
export interface CreerTransactionParams {
  description: string;
  /** Montant dans la devise du pays, entier strictement positif. */
  montant: number;
  /** URL de retour après paiement (callback FedaPay). */
  callbackUrl: string;
  client: {
    /** Nom complet du membre (prénom + nom). */
    nom: string;
    /** Numéro de téléphone complet du membre (indicatif + numéro local). */
    phone: string;
    /** Pays du membre : code pays, indicatif et devise envoyés à FedaPay. */
    pays: PaysFedapay;
  };
}

export interface ResultatCreerTransaction {
  /** Identifiant numérique FedaPay converti en chaîne. */
  idFedapay: string;
  /** Statut FedaPay au moment de la création (ex. 'pending'). */
  statut: string;
}

export interface ResultatGenererLien {
  token: string;
  urlPaiement: string;
}

/** Demande de paiement envoyée directement sur le téléphone du membre. */
export interface DemandePaiementParams {
  /** Transaction FedaPay déjà créée. */
  idFedapay: string;
  /** Code FedaPay de l'opérateur (ex. « mtn_open »). */
  mode: string;
  /** Numéro qui paie : indicatif + numéro local. */
  telephone: string;
  pays: PaysFedapay;
}

export interface TransactionFedapay {
  idFedapay: string;
  /** 'pending' | 'approved' | 'declined' | 'canceled' | 'expired' | 'transferred' */
  statut: string;
  /** Frais réels FedaPay (devise du pays). */
  fees: number;
}

/**
 * Interface du client FedaPay. Implémentée par `FedapayClientImpl` (production)
 * et `FedapayClientFaux` (tests).
 */
export interface IFedapayClient {
  creerTransaction(
    params: CreerTransactionParams,
  ): Promise<ResultatCreerTransaction>;
  genererLienPaiement(idFedapay: string): Promise<ResultatGenererLien>;
  /**
   * Envoie la demande de paiement sur le téléphone (sans page FedaPay).
   * Lève `PaiementRefuseError` si FedaPay refuse la demande, une autre erreur si
   * elle n'a pas pu partir. Si on ne sait pas si elle est partie (délai dépassé,
   * erreur 5xx), ne lève rien : le statut dira si le membre a payé.
   */
  envoyerDemandePaiement(params: DemandePaiementParams): Promise<void>;
  lireTransaction(idFedapay: string): Promise<TransactionFedapay>;
  /**
   * Crée un payout FedaPay et l'envoie immédiatement (`sendNow()`).
   * Lève `RetraitRefuseError` si FedaPay le refuse, une autre erreur si rien
   * n'est parti. Si on ne sait pas s'il est parti (délai dépassé, erreur 5xx,
   * réponse illisible), ne lève rien : le retrait reste en attente et le statut
   * relu chez FedaPay tranchera. Le déclarer échoué rendrait l'argent au membre
   * alors qu'il l'a peut-être reçu.
   */
  creerEtEnvoyerPayout(params: CreerPayoutParams): Promise<ResultatCreerPayout>;
  /**
   * Relit le statut d'un payout FedaPay.
   */
  lirePayout(idFedapayPayout: string): Promise<PayoutFedapay>;
  /**
   * Vérifie la signature HMAC du webhook et retourne l'événement parsé.
   * Lève une erreur si la signature est invalide.
   */
  verifierSignatureWebhook(
    corpsBrut: Buffer,
    entete: string,
  ): { name: string; object: Record<string, unknown> };
}

/** Token d'injection NestJS pour le client FedaPay. */
export const FEDAPAY_CLIENT = Symbol('FEDAPAY_CLIENT');
