import type { ConfigService } from '@nestjs/config';
import { PAYS_TEST } from '../pays/pays-service.faux';
import { FedapayClientImpl } from './fedapay-client.impl';
import { PaiementRefuseError, RetraitRefuseError } from './paiement-direct';

const mockRetrieve = jest.fn();
const mockCreerPayout = jest.fn();
jest.mock('fedapay', () => ({
  FedaPay: { setApiKey: jest.fn(), setEnvironment: jest.fn() },
  Transaction: { retrieve: (id: number): unknown => mockRetrieve(id) },
  Payout: { create: (d: unknown): unknown => mockCreerPayout(d) },
}));

describe('FedapayClientImpl.envoyerDemandePaiement', () => {
  const generateToken = jest.fn();
  const sendNowWithToken = jest.fn();
  const params = {
    idFedapay: '42',
    mode: 'mtn_open',
    telephone: '2290197000001',
    pays: PAYS_TEST,
  };

  const creerClient = (env: 'sandbox' | 'live') => {
    const client = new FedapayClientImpl({
      get: () => ({ env, secretKey: 'cle', webhookSecret: 'secret' }),
    } as unknown as ConfigService);
    const erreur = jest.spyOn(client['logger'], 'error').mockImplementation();
    return { client, erreur };
  };

  beforeEach(() => {
    jest.resetAllMocks();
    mockRetrieve.mockResolvedValue({ generateToken, sendNowWithToken });
    generateToken.mockResolvedValue({ token: 'tok', url: 'https://x' });
    sendNowWithToken.mockResolvedValue({});
  });

  it.each([
    ['live', 'mtn_open'],
    ['sandbox', 'momo_test'],
  ] as const)('%s : envoie avec le mode %s', async (env, mode) => {
    await creerClient(env).client.envoyerDemandePaiement(params);
    expect(sendNowWithToken).toHaveBeenCalledWith(mode, 'tok', {
      phone_number: { number: '0197000001', country: 'BJ' },
    });
  });

  it.each([400, 422])(
    'HTTP %i : demande refusée, numéro absent des logs',
    async (httpStatus) => {
      const { client, erreur } = creerClient('live');
      sendNowWithToken.mockRejectedValue({
        message: 'KO',
        httpStatus,
        errors: { phone: ['0197000001 invalide'] },
      });
      await expect(
        client.envoyerDemandePaiement(params),
      ).rejects.toBeInstanceOf(PaiementRefuseError);
      expect(erreur.mock.calls[0][0]).not.toContain('0197000001');
    },
  );

  it('HTTP 401 : erreur de service', async () => {
    sendNowWithToken.mockRejectedValue({ message: 'KO', httpStatus: 401 });
    await expect(
      creerClient('live').client.envoyerDemandePaiement(params),
    ).rejects.toMatchObject({ httpStatus: 401 });
  });

  it.each([500, null])(
    'HTTP %s : issue inconnue, pas d’erreur (le dépôt reste en attente)',
    async (httpStatus) => {
      sendNowWithToken.mockRejectedValue({ message: 'KO', httpStatus });
      await expect(
        creerClient('live').client.envoyerDemandePaiement(params),
      ).resolves.toBeUndefined();
    },
  );

  it('échec avant l’envoi (jeton) : erreur', async () => {
    generateToken.mockRejectedValue(new Error('Réseau KO'));
    await expect(
      creerClient('live').client.envoyerDemandePaiement(params),
    ).rejects.toThrow('Réseau KO');
    expect(sendNowWithToken).not.toHaveBeenCalled();
  });
});

describe('FedapayClientImpl.creerEtEnvoyerPayout', () => {
  const sendNow = jest.fn();
  const params = {
    montant: 1000,
    description: 'Retrait',
    referenceUnique: 'TX-1',
    mode: 'mtn_open',
    client: { nom: 'Alice Test', phone: '2290197000001', pays: PAYS_TEST },
  };
  const creerClient = (env: 'sandbox' | 'live', sandboxModeRetrait: string) => {
    const client = new FedapayClientImpl({
      get: () => ({
        env,
        secretKey: 'cle',
        webhookSecret: 'secret',
        sandboxNumeroRetrait: '64000001',
        sandboxModeRetrait,
      }),
    } as unknown as ConfigService);
    jest.spyOn(client['logger'], 'log').mockImplementation();
    const erreur = jest.spyOn(client['logger'], 'error').mockImplementation();
    return { client, erreur };
  };

  beforeEach(() => {
    jest.resetAllMocks();
    mockCreerPayout.mockResolvedValue({ id: 7, status: 'pending', sendNow });
    sendNow.mockResolvedValue({});
  });

  it.each([
    ['live', 'momo_test', 'mtn_open', '0197000001'],
    ['sandbox', 'momo_test', 'momo_test', '64000001'],
    ['sandbox', 'auto', undefined, '64000001'],
  ] as const)(
    '%s (réglage %s) : mode %s, versé au %s',
    async (env, reglage, mode, number) => {
      const { client } = creerClient(env, reglage);
      await expect(client.creerEtEnvoyerPayout(params)).resolves.toEqual({
        idFedapayPayout: '7',
        statut: 'pending',
      });
      const [envoye] = mockCreerPayout.mock.calls[0] as [{ mode?: string }];
      expect(envoye.mode).toBe(mode);
      expect(sendNow).toHaveBeenCalledWith({
        phone_number: { number, country: 'BJ' },
      });
    },
  );

  it.each([400, 422])(
    'HTTP %i à l’envoi : refusé, numéro absent des logs',
    async (httpStatus) => {
      const { client, erreur } = creerClient('live', '');
      sendNow.mockRejectedValue({
        message: 'KO',
        httpStatus,
        errors: { phone: ['0197000001 invalide'] },
      });
      await expect(client.creerEtEnvoyerPayout(params)).rejects.toBeInstanceOf(
        RetraitRefuseError,
      );
      expect(erreur.mock.calls[0][0]).not.toContain('0197000001');
    },
  );

  it('HTTP 401 : erreur de service', async () => {
    sendNow.mockRejectedValue({ message: 'KO', httpStatus: 401 });
    await expect(
      creerClient('live', '').client.creerEtEnvoyerPayout(params),
    ).rejects.toMatchObject({ httpStatus: 401 });
  });

  it.each([
    ['HTTP 500', { message: 'KO', httpStatus: 500 }],
    ['réseau coupé', { message: 'KO', httpStatus: null }],
    ['réponse illisible par le SDK', new TypeError('undefined')],
  ])('%s à l’envoi : peut-être parti, reste en attente', async (_n, err) => {
    sendNow.mockRejectedValue(err);
    await expect(
      creerClient('live', '').client.creerEtEnvoyerPayout(params),
    ).resolves.toEqual({ idFedapayPayout: '7', statut: 'pending' });
  });

  it('création impossible : erreur, rien n’est envoyé', async () => {
    mockCreerPayout.mockRejectedValue(new Error('Réseau KO'));
    await expect(
      creerClient('live', '').client.creerEtEnvoyerPayout(params),
    ).rejects.toThrow('Réseau KO');
    expect(sendNow).not.toHaveBeenCalled();
  });
});
