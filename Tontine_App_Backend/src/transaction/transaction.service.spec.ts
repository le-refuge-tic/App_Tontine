import { NotFoundException } from '@nestjs/common';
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
  let find: jest.Mock;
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
    find = jest.fn();
    const repo = {
      find,
      findOne: jest.fn(() => Promise.resolve({ ...tx })),
      manager: {
        transaction: (f: (m: EntityManager) => Promise<void>) => f(manager),
      },
    };
    service = new TransactionService(
      repo as unknown as Repository<Transaction>,
      { lireTransaction } as unknown as IFedapayClient,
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

  it.each(['pending', 'declined', 'canceled', 'expired'])(
    'laisse en attente un dépôt « %s » chez FedaPay',
    async (statut) => {
      lireTransaction.mockResolvedValue({ statut });
      const t = await service.findOneAJour(5, 1);
      expect(confirmer).not.toHaveBeenCalled();
      expect(t.statut).toBe(StatutTransaction.EN_ATTENTE);
    },
  );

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
    ['retrait', { type: TypeTransaction.RETRAIT }],
    ['dépôt sans identifiant FedaPay', { idFedapay: null }],
  ])("n'appelle pas FedaPay : %s", async (_nom, champs) => {
    Object.assign(tx, champs);
    await service.findOneAJour(5, 1);
    expect(lireTransaction).not.toHaveBeenCalled();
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
      find.mockResolvedValue([]);
      service.onApplicationBootstrap();
      expect(find).toHaveBeenCalledTimes(1);
    });
  });

  it("refuse la transaction d'un autre membre sans appeler FedaPay", async () => {
    await expect(service.findOneAJour(5, 2)).rejects.toThrow(NotFoundException);
    expect(lireTransaction).not.toHaveBeenCalled();
  });
});
