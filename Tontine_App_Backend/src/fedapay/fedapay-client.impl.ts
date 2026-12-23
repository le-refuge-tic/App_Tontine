import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Instance d'une transaction FedaPay (retournée par create/retrieve). */
interface TransactionInstance {
  id: number;
  status: string;
  fees?: number;
  generateToken: () => Promise<{ token: string; url: string }>;
  sendNowWithToken: (
    mode: string,
    token: string,
    params: { phone_number: { number: string; country: string } },
  ) => Promise<unknown>;
}

/** Erreur HTTP levée par le SDK FedaPay. */
interface ErreurHttpFedapay {
  httpStatus?: number | null;
  errorMessage?: unknown;
  errors?: unknown;
}

/**
 * Seul « opérateur » accepté par FedaPay en sandbox, d'après sa doc.
 * TODO(verifier) : à confirmer par un paiement de test.
 */
const MODE_SANDBOX = 'momo_test';

/** Instance d'un payout FedaPay (retournée par create/retrieve). */
interface PayoutInstance {
  id: number;
  status: string;
  fees?: number;
  amount_transferred?: number;
  last_error_code?: string | number | null;
  last_error_message?: string | null;
  sendNow: (params?: {
    phone_number: { number: string; country: string };
  }) => Promise<unknown>;
}

/** Valeur de `FEDAPAY_SANDBOX_MODE_RETRAIT` : aucun `mode` envoyé. */
const MODE_AUTO = 'auto';

/** Erreur FedaPay lisible dans les logs, sans numéro de téléphone. */
function detailErreur(err: unknown): string {
  const { httpStatus, errorMessage, errors } = (err ?? {}) as ErreurHttpFedapay;
  const detail = (JSON.stringify({ errorMessage, errors }) ?? '')
    .replace(/\d{8,}/g, '[numéro]')
    .slice(0, 500);
  return `HTTP ${httpStatus ?? 'aucun'} : ${(err as Error)?.message} ${detail}`;
}

/** Refus certain de FedaPay : la demande est mal formée ou interdite. */
function estRefus(err: unknown): boolean {
  const { httpStatus } = (err ?? {}) as ErreurHttpFedapay;
  return httpStatus === 400 || httpStatus === 422;
}

/**
 * Numéro local attendu par FedaPay : le numéro stocké sans l'indicatif du pays
 * (ex. 2290197000000 → 0197000000).
 * TODO(verifier) : la doc FedaPay montre aussi des numéros avec « +indicatif » ;
 * le format local fonctionne au Bénin, à confirmer pour les autres pays.
 */
export function numeroLocal(phone: string, indicatif: string): string {
  return phone.startsWith(indicatif) ? phone.slice(indicatif.length) : phone;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const FedaPay = require('fedapay') as {
  FedaPay: {
    setApiKey: (k: string) => void;
    setEnvironment: (e: string) => void;
  };
  Transaction: {
    create: (data: Record<string, unknown>) => Promise<TransactionInstance>;
    retrieve: (id: number) => Promise<TransactionInstance>;
  };
  Payout: {
    create: (data: Record<string, unknown>) => Promise<PayoutInstance>;
    retrieve: (id: number) => Promise<PayoutInstance>;
  };
  Webhook: {
    constructEvent: (
      payload: Buffer,
      sigHeader: string,
      secret: string,
    ) => { name: string; object: Record<string, unknown> };
  };
};

import type {
  CreerPayoutParams,
  CreerTransactionParams,
  DemandePaiementParams,
  IFedapayClient,
  PayoutFedapay,
  ResultatCreerPayout,
  ResultatCreerTransaction,
  ResultatGenererLien,
  TransactionFedapay,
} from './fedapay-client.interface';
import { FedapayConfig } from '../config/configuration';
import { PaiementRefuseError, RetraitRefuseError } from './paiement-direct';

/** Timeout des appels HTTP vers FedaPay (ms). */
const TIMEOUT_MS = 15_000;

/**
 * Implémentation réelle du client FedaPay via le SDK officiel `fedapay`.
 * Ne logue jamais les clés secrètes.
 */
@Injectable()
export class FedapayClientImpl implements IFedapayClient {
  private readonly logger = new Logger(FedapayClientImpl.name);
  private readonly webhookSecret: string;
  private readonly estSandbox: boolean;
  private readonly sandboxNumeroRetrait: string;
  private readonly sandboxModeRetrait: string;

  constructor(config: ConfigService) {
    const fedapayConfig = config.get<FedapayConfig>('fedapay')!;
    this.webhookSecret = fedapayConfig.webhookSecret;
    this.estSandbox = fedapayConfig.env !== 'live';
    this.sandboxNumeroRetrait = fedapayConfig.sandboxNumeroRetrait;
    this.sandboxModeRetrait = fedapayConfig.sandboxModeRetrait;

    FedaPay.FedaPay.setApiKey(fedapayConfig.secretKey);
    FedaPay.FedaPay.setEnvironment(fedapayConfig.env);
  }

  async creerTransaction(
    params: CreerTransactionParams,
  ): Promise<ResultatCreerTransaction> {
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS);

    const { pays } = params.client;
    const phoneRaw = numeroLocal(params.client.phone, pays.indicatif);

    const mots = params.client.nom.trim().split(/\s+/);
    const firstname = mots[0] ?? params.client.nom;
    const lastname = mots.slice(1).join(' ') || firstname;

    let instance: TransactionInstance;
    try {
      instance = await Promise.race([
        FedaPay.Transaction.create({
          description: params.description,
          amount: params.montant,
          currency: { iso: pays.codeDevise },
          callback_url: params.callbackUrl,
          customer: {
            firstname,
            lastname,
            phone_number: { number: phoneRaw, country: pays.code },
          },
        }),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener('abort', () =>
            reject(new Error('Timeout FedaPay creerTransaction')),
          ),
        ),
      ]);
    } catch (err: unknown) {
      this.logger.error(JSON.stringify(err, Object.getOwnPropertyNames(err)));
      throw err;
    }

    return { idFedapay: String(instance.id), statut: instance.status };
  }

  async genererLienPaiement(idFedapay: string): Promise<ResultatGenererLien> {
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS);

    // generateToken() est une méthode d'instance — on récupère d'abord l'instance.
    let instance: TransactionInstance;
    try {
      instance = await Promise.race([
        FedaPay.Transaction.retrieve(Number(idFedapay)),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener('abort', () =>
            reject(new Error('Timeout FedaPay retrieve')),
          ),
        ),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`FedaPay retrieve échoué (id=${idFedapay}) : ${msg}`);
      throw err;
    }

    let token: { token: string; url: string };
    try {
      token = await Promise.race([
        instance.generateToken(),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener('abort', () =>
            reject(new Error('Timeout FedaPay generateToken')),
          ),
        ),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `FedaPay generateToken échoué (id=${idFedapay}) : ${msg}`,
      );
      throw err;
    }

    return { token: token.token, urlPaiement: token.url };
  }

  async envoyerDemandePaiement(params: DemandePaiementParams): Promise<void> {
    // Deux étapes séparées : tant que la demande n'est pas partie, une erreur
    // est un échec certain ; ensuite, seul un refus explicite en est un.
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS);
    const delaiDepasse = new Promise<never>((_, reject) =>
      timeoutSignal.addEventListener('abort', () =>
        reject(new Error('Timeout FedaPay envoyerDemandePaiement')),
      ),
    );

    const instance = await Promise.race([
      FedaPay.Transaction.retrieve(Number(params.idFedapay)),
      delaiDepasse,
    ]);
    const { token } = await Promise.race([
      instance.generateToken(),
      delaiDepasse,
    ]);

    const mode = this.estSandbox ? MODE_SANDBOX : params.mode;
    try {
      await Promise.race([
        instance.sendNowWithToken(mode, token, {
          phone_number: {
            number: numeroLocal(params.telephone, params.pays.indicatif),
            country: params.pays.code,
          },
        }),
        delaiDepasse,
      ]);
    } catch (err: unknown) {
      const { httpStatus } = err as ErreurHttpFedapay;
      this.logger.error(
        `FedaPay sendNow échoué (id=${params.idFedapay}, mode=${mode}) ${detailErreur(err)}`,
      );
      if (estRefus(err)) throw new PaiementRefuseError();
      if (httpStatus && httpStatus < 500) throw err;
      // Délai dépassé, réseau ou 5xx : la demande est peut-être partie. Le
      // dépôt reste en attente, le webhook ou la relecture du statut trancheront.
    }
  }

  async lireTransaction(idFedapay: string): Promise<TransactionFedapay> {
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS);

    let instance: TransactionInstance;
    try {
      instance = await Promise.race([
        FedaPay.Transaction.retrieve(Number(idFedapay)),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener('abort', () =>
            reject(new Error('Timeout FedaPay lireTransaction')),
          ),
        ),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `FedaPay lireTransaction échoué (id=${idFedapay}) : ${msg}`,
      );
      throw err;
    }

    return {
      idFedapay: String(instance.id),
      statut: instance.status,
      fees: instance.fees ?? 0,
    };
  }

  verifierSignatureWebhook(
    corpsBrut: Buffer,
    entete: string,
  ): { name: string; object: Record<string, unknown> } {
    try {
      return FedaPay.Webhook.constructEvent(
        corpsBrut,
        entete,
        this.webhookSecret,
      );
    } catch (err: unknown) {
      this.logger.warn('Signature webhook FedaPay invalide.');
      throw err;
    }
  }

  async creerEtEnvoyerPayout(
    params: CreerPayoutParams,
  ): Promise<ResultatCreerPayout> {
    const { pays } = params.client;
    const numeroMembre = numeroLocal(params.client.phone, pays.indicatif);
    // En sandbox, les vrais numéros échouent toujours : l'argent (fictif) part
    // vers un numéro de test de FedaPay. En live, toujours vers le membre.
    const numero = this.estSandbox ? this.sandboxNumeroRetrait : numeroMembre;
    const mode = this.modeRetrait(params.mode);

    const mots = params.client.nom.trim().split(/\s+/);
    const firstname = mots[0] ?? params.client.nom;
    const lastname = mots.slice(1).join(' ') || firstname;

    // 1. Création : rien ne part encore, toute erreur est un échec certain.
    let payout: PayoutInstance;
    try {
      payout = await this.avecDelai(
        FedaPay.Payout.create({
          amount: params.montant,
          currency: { iso: pays.codeDevise },
          description: params.description,
          merchant_reference: params.referenceUnique,
          // Moyen choisi par le membre ; sinon FedaPay détecte l'opérateur.
          ...(mode ? { mode } : {}),
          customer: {
            firstname,
            lastname,
            phone_number: { number: numeroMembre, country: pays.code },
          },
        }),
        'Payout.create',
      );
    } catch (err: unknown) {
      this.logger.error(
        `FedaPay Payout.create échoué (mode=${mode ?? 'auto'}) ${detailErreur(err)}`,
      );
      if (estRefus(err)) throw new RetraitRefuseError();
      throw err;
    }
    // Gardé à part : le SDK modifie l'objet avec la réponse de l'envoi.
    const idFedapayPayout = String(payout.id);

    // 2. Envoi.
    try {
      await this.avecDelai(
        payout.sendNow({
          phone_number: { number: numero, country: pays.code },
        }),
        'payout.sendNow',
      );
    } catch (err: unknown) {
      this.logger.error(
        `FedaPay payout.sendNow échoué (id=${idFedapayPayout}, mode=${mode ?? 'auto'}) ${detailErreur(err)}`,
      );
      if (estRefus(err)) throw new RetraitRefuseError();
      const { httpStatus } = (err ?? {}) as ErreurHttpFedapay;
      if (httpStatus && httpStatus < 500) throw err;
      // Peut-être parti : le retrait reste en attente.
      return { idFedapayPayout, statut: 'pending' };
    }

    this.logger.log(
      `Payout ${idFedapayPayout} envoyé (mode=${mode ?? 'auto'}, statut=${payout.status}).`,
    );
    return { idFedapayPayout, statut: payout.status };
  }

  /** `mode` d'un retrait : réglage de test en sandbox, choix du membre en live. */
  private modeRetrait(modeMembre?: string): string | undefined {
    if (!this.estSandbox) return modeMembre;
    return this.sandboxModeRetrait === MODE_AUTO
      ? undefined
      : this.sandboxModeRetrait;
  }

  /** Limite la durée d'un appel FedaPay. */
  private async avecDelai<T>(appel: Promise<T>, nom: string): Promise<T> {
    let minuteur: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        appel,
        new Promise<never>((_, reject) => {
          minuteur = setTimeout(
            () => reject(new Error(`Timeout FedaPay ${nom}`)),
            TIMEOUT_MS,
          );
        }),
      ]);
    } finally {
      clearTimeout(minuteur);
    }
  }

  async lirePayout(idFedapayPayout: string): Promise<PayoutFedapay> {
    const timeoutSignal = AbortSignal.timeout(TIMEOUT_MS);

    let payout: PayoutInstance;
    try {
      payout = await Promise.race([
        FedaPay.Payout.retrieve(Number(idFedapayPayout)),
        new Promise<never>((_, reject) =>
          timeoutSignal.addEventListener('abort', () =>
            reject(new Error('Timeout FedaPay Payout.retrieve')),
          ),
        ),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `FedaPay lirePayout échoué (id=${idFedapayPayout}) : ${msg}`,
      );
      throw err;
    }

    return {
      idFedapayPayout: String(payout.id),
      statut: payout.status,
      fees: payout.fees ?? 0,
      amountTransferred: payout.amount_transferred ?? 0,
      erreur:
        [payout.last_error_code, payout.last_error_message]
          .filter((v) => v != null && v !== '')
          .join(' : ') || null,
    };
  }
}
