import { BadRequestException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { paysServiceFaux } from '../pays/pays-service.faux';
import { PaysService } from '../pays/pays.service';
import { Membre } from './entities/membre.entity';
import { MembreController } from './membre.controller';
import { MembreService } from './membre.service';
import { Role } from '../common/enums';

describe('Modification d’un membre', () => {
  const repo = {
    update: jest.fn(),
    findOneBy: jest.fn(),
    existsBy: jest.fn(),
  };
  const service = new MembreService(
    repo as unknown as Repository<Membre>,
    {} as Repository<Portefeuille>,
    {} as ConfigService,
    paysServiceFaux as PaysService,
  );
  const controleur = new MembreController(service);
  const membre = Object.assign(new Membre(), {
    id: 1,
    codePays: 'BJ',
    role: Role.MEMBRE,
  });
  const admin = Object.assign(new Membre(), { id: 9, role: Role.ADMIN });

  beforeEach(() => {
    jest.clearAllMocks();
    repo.findOneBy.mockResolvedValue(membre);
    repo.existsBy.mockResolvedValue(false);
  });

  it('laisse un membre changer son nom', async () => {
    await controleur.update(1, { nom: 'Awa' }, membre);
    expect(repo.update).toHaveBeenCalledWith(1, { nom: 'Awa' });
  });

  it('refuse (403) qu’un membre change son numéro', async () => {
    await expect(
      controleur.update(1, { phone: '0197000001' }, membre),
    ).rejects.toMatchObject({ status: 403 });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('normalise le numéro changé par un administrateur', async () => {
    await controleur.update(1, { phone: '01 97 00 00 01' }, admin);
    expect(repo.update).toHaveBeenCalledWith(1, { phone: '2290197000001' });
  });

  it('refuse un numéro au mauvais format, ou déjà pris', async () => {
    await expect(
      controleur.update(1, { phone: '123' }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    repo.existsBy.mockResolvedValue(true);
    await expect(
      controleur.update(1, { phone: '0197000001' }, admin),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('ne fait rien sans champ à modifier', async () => {
    await controleur.update(1, {}, membre);
    expect(repo.update).not.toHaveBeenCalled();
  });
});
