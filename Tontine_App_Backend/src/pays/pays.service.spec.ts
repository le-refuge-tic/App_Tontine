import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PaysService } from './pays.service';
import { Pays } from './entities/pays.entity';
import { MoyenPaiement } from './entities/moyen-paiement.entity';
import { Membre } from '../membre/entities/membre.entity';
import { ActionAdmin } from '../admin/entities/action-admin.entity';
import { MOYEN_RETRAIT_TEST, PAYS_TEST } from './pays-service.faux';
import {
  estPhoneValide,
  normaliserPhone,
  PaysTelephone,
} from '../common/utils/telephone.util';
import { numeroLocal } from '../fedapay/fedapay-client.impl';

const TOGO: PaysTelephone = { indicatif: '228', longueurNumero: 8 };

describe('normaliserPhone / estPhoneValide (selon le pays)', () => {
  it('Bénin : 10 chiffres locaux → indicatif ajouté', () => {
    expect(normaliserPhone('0197000000', PAYS_TEST)).toBe('2290197000000');
  });

  it('Bénin : numéro déjà complet, avec + et espaces → inchangé', () => {
    expect(normaliserPhone('+229 01 97 00 00 00', PAYS_TEST)).toBe(
      '2290197000000',
    );
  });

  it('Togo : 8 chiffres locaux → 228 + 8 chiffres', () => {
    expect(normaliserPhone('90000000', TOGO)).toBe('22890000000');
    expect(estPhoneValide('22890000000', TOGO)).toBe(true);
  });

  it('Togo : un numéro béninois à 10 chiffres est invalide', () => {
    const phone = normaliserPhone('0197000000', TOGO);
    expect(estPhoneValide(phone, TOGO)).toBe(false);
  });
});

describe('numeroLocal (FedaPay)', () => {
  it("retire l'indicatif du pays", () => {
    expect(numeroLocal('2290197000000', '229')).toBe('0197000000');
    expect(numeroLocal('22890000000', '228')).toBe('90000000');
  });

  it("laisse le numéro tel quel s'il ne commence pas par l'indicatif", () => {
    expect(numeroLocal('0197000000', '228')).toBe('0197000000');
  });
});

describe('PaysService', () => {
  let service: PaysService;

  const paysRepo = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    save: jest.fn((p: unknown) => p),
    manager: { transaction: jest.fn() },
  };
  const moyenRepo = {
    findOneBy: jest.fn(),
    count: jest.fn(),
    save: jest.fn((m: unknown) => m),
    manager: { transaction: jest.fn() },
  };
  const membreRepo = { findOne: jest.fn(), existsBy: jest.fn() };
  const actionRepo = {
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => v),
  };
  const fakeManager = {
    getRepository: jest.fn((entite: unknown) => {
      if (entite === Pays) return paysRepo;
      if (entite === MoyenPaiement) return moyenRepo;
      if (entite === ActionAdmin) return actionRepo;
      if (entite === Membre) return membreRepo;
      return {};
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    paysRepo.manager.transaction.mockImplementation(
      (cb: (m: typeof fakeManager) => unknown) => cb(fakeManager),
    );
    moyenRepo.manager.transaction.mockImplementation(
      (cb: (m: typeof fakeManager) => unknown) => cb(fakeManager),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaysService,
        { provide: `${Pays.name}Repository`, useValue: paysRepo },
        { provide: `${MoyenPaiement.name}Repository`, useValue: moyenRepo },
        { provide: `${Membre.name}Repository`, useValue: membreRepo },
      ],
    }).compile();
    service = module.get(PaysService);
  });

  it("trouverActif : pays fermé ou inconnu → 400 (pas d'inscription)", async () => {
    paysRepo.findOneBy.mockResolvedValue(null);
    await expect(service.trouverActif('sn')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(paysRepo.findOneBy).toHaveBeenCalledWith({
      code: 'SN',
      actif: true,
    });
  });

  it('duMembre : renvoie le pays du membre', async () => {
    membreRepo.findOne.mockResolvedValue({ id: 7, pays: PAYS_TEST });
    await expect(service.duMembre(7)).resolves.toBe(PAYS_TEST);
    await expect(service.fuseauDuMembre(7)).resolves.toBe('Africa/Porto-Novo');
  });

  it('duMembre : membre inconnu → 404', async () => {
    membreRepo.findOne.mockResolvedValue(null);
    await expect(service.duMembre(99)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('moyenDeRetrait : exige un moyen actif, de retrait, du pays du membre', async () => {
    moyenRepo.findOneBy.mockResolvedValue(null);
    await expect(service.moyenDeRetrait('BJ', 6)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(moyenRepo.findOneBy).toHaveBeenCalledWith({
      id: 6,
      codePays: 'BJ',
      actif: true,
      retrait: true,
    });
  });

  it('moyenDeCollecte : exige un moyen actif, de collecte, du pays du membre', async () => {
    moyenRepo.findOneBy.mockResolvedValue(null);
    await expect(service.moyenDeCollecte('BJ', 6)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(moyenRepo.findOneBy).toHaveBeenCalledWith({
      id: 6,
      codePays: 'BJ',
      actif: true,
      collecte: true,
    });
  });

  it('modifierPays : activation refusée sans moyen de retrait', async () => {
    paysRepo.findOne.mockResolvedValue({ ...PAYS_TEST, actif: false });
    moyenRepo.count.mockResolvedValue(0);
    await expect(
      service.modifierPays(1, 'SN', { actif: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(paysRepo.save).not.toHaveBeenCalled();
  });

  it('modifierPays : activation acceptée et journalisée', async () => {
    paysRepo.findOne.mockResolvedValue({ ...PAYS_TEST, actif: false });
    moyenRepo.count.mockResolvedValue(1);
    const pays = await service.modifierPays(1, 'BJ', { actif: true });
    expect(pays.actif).toBe(true);
    expect(actionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        entite: 'pays',
        entiteId: 'BJ',
        membreCible: null,
      }),
    );
  });

  it("modifierMoyenPaiement : refuse de retirer le dernier moyen de retrait d'un pays actif", async () => {
    moyenRepo.findOneBy.mockResolvedValue({ ...MOYEN_RETRAIT_TEST });
    paysRepo.findOne.mockResolvedValue(PAYS_TEST);
    moyenRepo.count.mockResolvedValue(1);
    await expect(
      service.modifierMoyenPaiement(1, 1, { retrait: false }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(moyenRepo.save).not.toHaveBeenCalled();
  });

  it("modifierMoyenPaiement : accepte s'il reste un autre moyen de retrait", async () => {
    moyenRepo.findOneBy.mockResolvedValue({ ...MOYEN_RETRAIT_TEST });
    paysRepo.findOne.mockResolvedValue(PAYS_TEST);
    moyenRepo.count.mockResolvedValue(2);
    const moyen = await service.modifierMoyenPaiement(1, 1, { actif: false });
    expect(moyen.actif).toBe(false);
    expect(actionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ entite: 'moyen_paiement', entiteId: '1' }),
    );
  });

  it.each([
    [true, 'refusé'],
    [false, 'accepté'],
  ])(
    'modifierMoyenPaiement : dernier retrait d’un pays fermé, avec des comptes = %s → %s',
    async (comptes) => {
      moyenRepo.findOneBy.mockResolvedValue({ ...MOYEN_RETRAIT_TEST });
      paysRepo.findOne.mockResolvedValue({ ...PAYS_TEST, actif: false });
      moyenRepo.count.mockResolvedValue(1);
      membreRepo.existsBy.mockResolvedValue(comptes);
      const essai = service.modifierMoyenPaiement(1, 1, { retrait: false });
      if (comptes) {
        await expect(essai).rejects.toBeInstanceOf(BadRequestException);
      } else {
        expect((await essai).retrait).toBe(false);
      }
    },
  );

  it('aucun changement : rien au journal', async () => {
    moyenRepo.findOneBy.mockResolvedValue({ ...MOYEN_RETRAIT_TEST });
    paysRepo.findOne.mockResolvedValue({ ...PAYS_TEST });
    await service.modifierMoyenPaiement(1, 1, { actif: true });
    await service.modifierPays(1, 'BJ', { actif: true });
    expect(actionRepo.save).not.toHaveBeenCalled();
  });
});
