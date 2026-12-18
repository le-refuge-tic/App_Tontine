import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PortefeuilleService } from './portefeuille.service';
import { Portefeuille } from './entities/portefeuille.entity';
import { Transaction } from '../transaction/entities/transaction.entity';

const PORTEFEUILLE_REPO_TOKEN = `${Portefeuille.name}Repository`;
const TX_REPO_TOKEN = `${Transaction.name}Repository`;

/** Ligne de cycle telle que la renvoie la requête de `etatsCyclesRetrait`. */
function ligneCycle(
  statut: 'en_cours' | 'termine',
  verse: number,
  fonds: number,
  retire = 0,
) {
  return {
    id: 1,
    numero: 1,
    date_debut: '2026-12-01',
    date_fin: '2026-12-31',
    statut,
    boucle: false,
    verse: String(verse),
    fonds: String(fonds),
    retire: String(retire),
    en_attente: '0',
  };
}

describe('PortefeuilleService', () => {
  let service: PortefeuilleService;

  const portefeuilleRepo = {
    findOne: jest.fn(),
    find: jest.fn(),
    manager: { query: jest.fn() },
  };

  // QueryBuilder pour les retraits en attente (retourne 0 par défaut).
  const txQb = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({ total: '0' }),
  };
  const txRepo = { createQueryBuilder: jest.fn(() => txQb) };

  beforeEach(async () => {
    jest.clearAllMocks();
    txQb.select.mockReturnThis();
    txQb.where.mockReturnThis();
    txQb.andWhere.mockReturnThis();
    txQb.getRawOne.mockResolvedValue({ total: '0' });
    portefeuilleRepo.manager.query.mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PortefeuilleService,
        { provide: PORTEFEUILLE_REPO_TOKEN, useValue: portefeuilleRepo },
        { provide: TX_REPO_TOKEN, useValue: txRepo },
      ],
    }).compile();
    service = module.get(PortefeuilleService);
  });

  function portefeuille(soldeCotisation: number, soldeBloque = 0) {
    return Object.assign(new Portefeuille(), {
      id: 1,
      soldeCotisation,
      soldeEpargne: 0,
      soldeBloque,
      membre: { id: 7 } as never,
    });
  }

  it('vaut 0 partout quand il n’y a aucune écriture', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(portefeuille(0, 0));
    expect(await service.trouverMoi(7)).toEqual({
      soldeCotisation: 0,
      soldeEpargne: 0,
      soldeBloque: 0,
      fondsCaisseRetenu: 0,
      retirable: 0,
    });
  });

  it('le fonds de caisse n’est plus dans le solde : retirable = solde − bloqué − en attente', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(portefeuille(15000, 1000));
    portefeuilleRepo.manager.query.mockResolvedValueOnce([
      ligneCycle('en_cours', 15500, 500),
    ]);
    txQb.getRawOne.mockResolvedValueOnce({ total: '2000' });

    const vue = await service.trouverMoi(7);

    expect(vue.fondsCaisseRetenu).toBe(500); // montré au membre, pour information
    expect(vue.retirable).toBe(15000 - 1000 - 2000);
  });

  it('fonds montré : cycles en cours ou avec de l’argent, pas les cycles vidés', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(portefeuille(1000));
    portefeuilleRepo.manager.query.mockResolvedValueOnce([
      ligneCycle('en_cours', 0, 0),
      ligneCycle('termine', 1500, 500),
      ligneCycle('termine', 1500, 500, 1000),
    ]);
    expect((await service.trouverMoi(7)).fondsCaisseRetenu).toBe(500);
  });

  it('ne descend jamais sous zéro', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(portefeuille(300, 500));
    expect((await service.trouverMoi(7)).retirable).toBe(0);
  });

  it('lève 404 si le membre n’a pas de portefeuille', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.trouverMoi(7)).rejects.toThrow(NotFoundException);
  });

  it('retirableDuMois renvoie le retirable', async () => {
    portefeuilleRepo.findOne.mockResolvedValueOnce(portefeuille(4500, 0));
    expect(await service.retirableDuMois(7)).toBe(4500);
  });
});
