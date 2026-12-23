import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { StatutTransaction, TypeTransaction } from '../common/enums';
import type { IFedapayClient } from '../fedapay/fedapay-client.interface';
import type { NotificationService } from '../notification/notification.service';
import type { PaysService } from '../pays/pays.service';
import { Transaction } from './entities/transaction.entity';
import { TransactionService } from './transaction.service';

describe('TransactionService : dépôts vérifiés chez FedaPay', () => {
  const manager = {} as EntityManager;
  let tx: Transaction;
  let lireTransaction: jest.Mock;
  let lirePayout: jest.Mock;
  let find: jest.Mock;
  let update: jest.Mock;
  let confirmer: jest.SpyInstance;
  let service: TransactionService;

  beforeEach(() => {
    tx = {
      id: 5,
      type: TypeTransaction.DEPOT,
      statut: StatutTransaction.EN_ATTENTE,
      idFedapay: '561620',
      membre: { id: 1 },
    } as Transaction;
    lireTransaction = jest.fn();
    lirePayout = jest.fn();
    find = jest.fn().mockResolvedValue([]);
    // Comme la base : ne change la ligne que si elle est encore en attente.
    update = jest.fn(
      (
        critere: { id?: number; statut: StatutTransaction },
        valeurs: Partial<Transaction>,
      ) => {
        if (critere.id === tx.id && critere.statut === tx.statut) {
          Object.assign(tx, valeurs);
        }
        return Promise.resolve({});
      },
    );
    const repo = {
      find,
      update,
      findOne: jest.fn(() => Promise.resolve({ ...tx })),
      manager: {
        transaction: (f: (m: EntityManager) => Promise<void>) => f(manager),
        getRepository: () => ({ update }),
      },
    };
    service = new TransactionService(
      repo as unknown as Repository<Transaction>,
      { lireTransaction, lirePayout } as unknown as IFedapayClient,
      {} as NotificationService,
      {} as PaysService,
    );
    confirmer = jest.spyOn(service, 'confirmer').mockImplementation(() => {
      tx.statut = StatutTransaction.REUSSI;
      return Promise.resolve();
    });
    jest.spyOn(service['logger'], 'warn').mockImplementation();
    jest.spyOn(service['logger'], 'error').mockImplementation();
  });

  it.each(['approved', 'transferred'])(
    'confirme un dépôt « %s » chez FedaPay même sans webhook',
    async (statut) => {
      lireTransaction.mockResolvedValue({ statut });
      const t = await service.findOneAJour(5, 1);
      expect(confirmer).toHaveBeenCalledWith(5, manager);
      expect(t.statut).toBe(StatutTransaction.REUSSI);
    },
  );

  it.each(['pending', 'declined', 'canceled'])(
    'laisse en attente un dépôt « %s » chez FedaPay',
    async (statut) => {
      lireTransaction.mockResolvedValue({ statut });
      const t = await service.findOneAJour(5, 1);
      expect(confirmer).not.toHaveBeenCalled();
      expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
    },
  );

  it('passe à « echoue » un dépôt expiré chez FedaPay', async () => {
    lireTransaction.mockResolvedValue({ statut: 'expired' });
    const t = await service.findOneAJour(5, 1);
    expect(t.statut).toBe(StatutTransaction.ECHOUE);
  });

  it('renvoie le dépôt en attente si FedaPay est injoignable', async () => {
    lireTransaction.mockRejectedValue(new Error('Réseau KO'));
    const t = await service.findOneAJour(5, 1);
    expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
  });

  it('renvoie le dépôt en attente si la confirmation échoue', async () => {
    lireTransaction.mockResolvedValue({ statut: 'approved' });
    confirmer.mockRejectedValue(new Error('Base KO'));
    const t = await service.findOneAJour(5, 1);
    expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
  });

  it.each([
    ['dépôt déjà réussi', { statut: StatutTransaction.REUSSI }],
    ['dépôt sans identifiant FedaPay', { idFedapay: null }],
  ])("n'appelle pas FedaPay : %s", async (_nom, champs) => {
    Object.assign(tx, champs);
    await service.findOneAJour(5, 1);
    expect(lireTransaction).not.toHaveBeenCalled();
  });

  describe('retraits', () => {
    beforeEach(() => {
      tx.type = TypeTransaction.RETRAIT;
      tx.dateOperation = new Date();
    });

    it('« sent » chez FedaPay : confirmé sans webhook', async () => {
      lirePayout.mockResolvedValue({ statut: 'sent', erreur: null });
      const t = await service.findOneAJour(5, 1);
      expect(confirmer).toHaveBeenCalledWith(5, manager);
      expect(t.statut).toBe(StatutTransaction.REUSSI);
    });

    it('« failed » chez FedaPay : échoué, raison dans les logs', async () => {
      const avertir = jest.spyOn(service['logger'], 'warn');
      lirePayout.mockResolvedValue({ statut: 'failed', erreur: 'E42' });
      const t = await service.findOneAJour(5, 1);
      expect(confirmer).not.toHaveBeenCalled();
      expect(t.statut).toBe(StatutTransaction.ECHOUE);
      expect(avertir.mock.calls[0][0]).toContain('E42');
    });

    it.each(['pending', 'started', 'processing', 'scheduled'])(
      '« %s » chez FedaPay : reste en attente',
      async (statut) => {
        lirePayout.mockResolvedValue({ statut, erreur: null });
        const t = await service.findOneAJour(5, 1);
        expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
      },
    );

    it('FedaPay injoignable : reste en attente', async () => {
      lirePayout.mockRejectedValue(new Error('Réseau KO'));
      const t = await service.findOneAJour(5, 1);
      expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
    });

    it.each([
      ['déjà réussi', { statut: StatutTransaction.REUSSI }],
      ['déjà échoué', { statut: StatutTransaction.ECHOUE }],
      ['sans identifiant FedaPay', { idFedapay: null }],
    ])("n'appelle pas FedaPay : %s", async (_nom, champs) => {
      Object.assign(tx, champs);
      await service.findOneAJour(5, 1);
      expect(lirePayout).not.toHaveBeenCalled();
    });

    it('la tâche confirme les retraits versés', async () => {
      find.mockResolvedValue([{ ...tx }]);
      lirePayout.mockResolvedValue({ statut: 'sent', erreur: null });
      await service.verifierRetraitsEnAttente();
      expect(confirmer).toHaveBeenCalledWith(5, manager);
    });
  });

  describe('tâche automatique', () => {
    const depot = (id: number) => ({ ...tx, id, idFedapay: String(id) });

    it('confirme les dépôts payés, même si la lecture d’un autre échoue', async () => {
      find.mockResolvedValue([depot(4), depot(5), depot(6)]);
      lireTransaction.mockImplementation((id: string) => {
        if (id === '4') return Promise.reject(new Error('Réseau KO'));
        return Promise.resolve({
          statut: id === '5' ? 'pending' : 'approved',
        });
      });
      await service.verifierDepotsEnAttente();
      expect(confirmer).toHaveBeenCalledTimes(1);
      expect(confirmer).toHaveBeenCalledWith(6, manager);
    });

    it('ne lève pas d’erreur si la base est injoignable', async () => {
      find.mockRejectedValue(new Error('Base KO'));
      await expect(service.verifierDepotsEnAttente()).resolves.toBeUndefined();
    });

    it('se lance au démarrage du serveur', () => {
      service.onApplicationBootstrap();
      // Dépôts en attente, dépôts refusés ou annulés, retraits en attente.
      expect(find).toHaveBeenCalledTimes(3);
    });

    it.each([StatutTransaction.ECHOUE, StatutTransaction.ANNULE])(
      'crédite un dépôt « %s » finalement payé',
      async (statut) => {
        tx.statut = statut;
        find.mockResolvedValue([{ ...tx }]);
        lireTransaction.mockResolvedValue({ statut: 'approved' });
        await service.verifierDepotsFermes();
        expect(confirmer).toHaveBeenCalledWith(5, manager);
      },
    );

    it('ferme les dépôts jamais transmis à FedaPay', async () => {
      await service.verifierDepotsEnAttente();
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          type: TypeTransaction.DEPOT,
          statut: StatutTransaction.EN_ATTENTE,
        }),
        { statut: StatutTransaction.ECHOUE },
      );
    });
  });

  describe('annuler', () => {
    it.each([
      ['pending', StatutTransaction.ANNULE],
      ['declined', StatutTransaction.ECHOUE],
      ['canceled', StatutTransaction.ECHOUE],
      ['expired', StatutTransaction.ECHOUE],
      ['approved', StatutTransaction.REUSSI],
    ])('dépôt « %s » chez FedaPay → « %s »', async (statut, attendu) => {
      lireTransaction.mockResolvedValue({ statut });
      expect((await service.annuler(5, 1)).statut).toBe(attendu);
    });

    it('FedaPay injoignable : refuse, le membre a peut-être déjà payé', async () => {
      lireTransaction.mockRejectedValue(new Error('Réseau KO'));
      await expect(service.annuler(5, 1)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(tx.statut).toBe(StatutTransaction.EN_ATTENTE);
    });

    it('annule un dépôt pas encore transmis à FedaPay', async () => {
      tx.idFedapay = null;
      const t = await service.annuler(5, 1);
      expect(t.statut).toBe(StatutTransaction.ANNULE);
    });

    it("n'annule pas un dépôt payé dont la confirmation échoue", async () => {
      lireTransaction.mockResolvedValue({ statut: 'approved' });
      confirmer.mockRejectedValue(new Error('Base KO'));
      const t = await service.annuler(5, 1);
      expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
    });

    it("n'écrase pas un dépôt confirmé par le webhook entre-temps", async () => {
      lireTransaction.mockImplementation(() => {
        tx.statut = StatutTransaction.REUSSI;
        return Promise.resolve({ statut: 'pending' });
      });
      const t = await service.annuler(5, 1);
      expect(t.statut).toBe(StatutTransaction.REUSSI);
    });

    it.each([
      StatutTransaction.REUSSI,
      StatutTransaction.ECHOUE,
      StatutTransaction.ANNULE,
    ])('renvoie tel quel un dépôt déjà « %s »', async (statut) => {
      tx.statut = statut;
      expect((await service.annuler(5, 1)).statut).toBe(statut);
      expect(lireTransaction).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
    });

    it("refuse un retrait, et le dépôt d'un autre membre", async () => {
      await expect(service.annuler(5, 2)).rejects.toThrow(NotFoundException);
      tx.type = TypeTransaction.RETRAIT;
      await expect(service.annuler(5, 1)).rejects.toThrow(ConflictException);
      expect(update).not.toHaveBeenCalled();
    });
  });

  it("refuse la transaction d'un autre membre sans appeler FedaPay", async () => {
    await expect(service.findOneAJour(5, 2)).rejects.toThrow(NotFoundException);
    expect(lireTransaction).not.toHaveBeenCalled();
  });
});
