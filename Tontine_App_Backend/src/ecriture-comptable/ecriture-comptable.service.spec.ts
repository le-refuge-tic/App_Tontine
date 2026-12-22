import { Repository } from 'typeorm';
import { EcritureComptableService } from './ecriture-comptable.service';
import { EcritureComptable } from './entities/ecriture-comptable.entity';

describe('EcritureComptableService.findAll', () => {
  const creerService = () => {
    const find = jest.fn().mockResolvedValue([]);
    const repo = { find } as unknown as Repository<EcritureComptable>;
    return { service: new EcritureComptableService(repo), find };
  };

  it('trie un membre de la plus récente à la plus ancienne', async () => {
    const { service, find } = creerService();
    await service.findAll(7);
    expect(find).toHaveBeenCalledWith({
      where: { membre: { id: 7 } },
      order: { date: 'DESC', id: 'DESC' },
    });
  });

  it('trie aussi toutes les écritures (administrateur)', async () => {
    const { service, find } = creerService();
    await service.findAll();
    expect(find).toHaveBeenCalledWith({
      where: {},
      order: { date: 'DESC', id: 'DESC' },
    });
  });
});
