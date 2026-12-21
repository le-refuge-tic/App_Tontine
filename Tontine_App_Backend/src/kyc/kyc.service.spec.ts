import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { NotificationService } from '../notification/notification.service';
import type { SoumettreKycDto } from './dto/kyc.dto';
import {
  DossierKyc,
  StatutKyc,
  TypePieceIdentite,
} from './entities/dossier-kyc.entity';
import { AGE_MINIMUM_KYC, KycService, PhotosKycRecues } from './kyc.service';
import type { PlafondRetraitKycService } from './plafond-retrait-kyc.service';
import { StockageMemoireFaux } from './stockage/stockage-memoire.faux';
import { StockageNonConfigure } from './stockage/stockage-non-configure';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function photo(contenu: Buffer = JPEG): Express.Multer.File[] {
  return [{ buffer: contenu, size: contenu.length } as Express.Multer.File];
}

const dossierValide = (
  typePiece = TypePieceIdentite.CARTE_IDENTITE,
): SoumettreKycDto => ({
  nomComplet: 'Alice Akouavi Dupont',
  dateNaissance: '1990-05-14',
  adresse: 'Cotonou, Akpakpa',
  typePiece,
  numeroPiece: 'B1234567',
});

const photosCompletes = (): PhotosKycRecues => ({
  recto: photo(),
  verso: photo(),
  selfie: photo(),
});

describe('KycService.soumettre', () => {
  let stockage: StockageMemoireFaux;
  let dossierActif: Partial<DossierKyc> | null;
  let enregistres: { dossiers: unknown[]; pieces: unknown[] };
  let service: KycService;

  beforeEach(() => {
    stockage = new StockageMemoireFaux();
    dossierActif = null;
    enregistres = { dossiers: [], pieces: [] };
    const manager = {
      getRepository: (entite: { name: string }) => ({
        create: (d: unknown) => d,
        save: (d: unknown) => {
          if (entite.name === 'DossierKyc') {
            enregistres.dossiers.push(d);
            return Promise.resolve({ ...(d as object), id: 9 });
          }
          enregistres.pieces.push(...(d as unknown[]));
          return Promise.resolve(d);
        },
      }),
    };
    const dossierRepo = {
      findOne: jest.fn(() => Promise.resolve(dossierActif)),
      manager: {
        transaction: (cb: (m: unknown) => Promise<unknown>) => cb(manager),
      },
    } as unknown as Repository<DossierKyc>;
    service = new KycService(
      dossierRepo,
      stockage,
      {} as PlafondRetraitKycService,
      { create: jest.fn() } as unknown as NotificationService,
    );
    // L'état renvoyé après l'envoi n'est pas testé ici.
    jest.spyOn(service, 'etatMembre').mockResolvedValue({} as never);
  });

  it('enregistre le dossier et ses 3 photos (clés privées par membre)', async () => {
    await service.soumettre(5, dossierValide(), photosCompletes());

    expect(enregistres.dossiers).toEqual([
      expect.objectContaining({
        membre: { id: 5 },
        statut: StatutKyc.EN_ATTENTE,
        nomComplet: 'Alice Akouavi Dupont',
      }),
    ]);
    expect(enregistres.pieces).toHaveLength(3);
    const cles = [...stockage.fichiers.keys()];
    expect(cles).toHaveLength(3);
    for (const cle of cles) {
      expect(cle).toMatch(/^kyc\/5\/[0-9a-f-]{36}\/(recto|verso|selfie)\.jpg$/);
    }
  });

  it('passeport : le verso n’est pas demandé', async () => {
    await service.soumettre(5, dossierValide(TypePieceIdentite.PASSEPORT), {
      recto: photo(),
      selfie: photo(),
    });
    expect(enregistres.pieces).toHaveLength(2);
  });

  it('carte d’identité sans verso : 400, rien n’est envoyé', async () => {
    await expect(
      service.soumettre(5, dossierValide(), {
        recto: photo(),
        selfie: photo(),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(stockage.fichiers.size).toBe(0);
  });

  it('selfie manquant : 400', async () => {
    await expect(
      service.soumettre(5, dossierValide(), { recto: photo(), verso: photo() }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('fichier qui n’est pas une image (PDF annoncé en JPEG) : 400', async () => {
    await expect(
      service.soumettre(5, dossierValide(), {
        ...photosCompletes(),
        recto: photo(Buffer.from('%PDF-1.7 ...')),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(stockage.fichiers.size).toBe(0);
  });

  it('date de naissance dans le futur ou trop ancienne : 400', async () => {
    for (const dateNaissance of ['2999-01-01', '1899-12-31']) {
      await expect(
        service.soumettre(
          5,
          { ...dossierValide(), dateNaissance },
          photosCompletes(),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  describe('âge minimum (18 ans)', () => {
    /** Date AAAA-MM-JJ d'il y a `ans` années, décalée de `jours`. */
    const ilYa = (ans: number, jours = 0): string => {
      const d = new Date();
      d.setUTCFullYear(d.getUTCFullYear() - ans);
      d.setUTCDate(d.getUTCDate() + jours);
      return d.toISOString().slice(0, 10);
    };

    it('mineur (18 ans demain) : 400, rien n’est envoyé', async () => {
      await expect(
        service.soumettre(
          5,
          { ...dossierValide(), dateNaissance: ilYa(AGE_MINIMUM_KYC, 1) },
          photosCompletes(),
        ),
      ).rejects.toThrow(`au moins ${AGE_MINIMUM_KYC} ans`);
      expect(stockage.fichiers.size).toBe(0);
    });

    it('18 ans aujourd’hui : accepté', async () => {
      await service.soumettre(
        5,
        { ...dossierValide(), dateNaissance: ilYa(AGE_MINIMUM_KYC) },
        photosCompletes(),
      );
      expect(enregistres.dossiers).toHaveLength(1);
    });
  });

  it('dossier déjà en attente ou vérifié : 409, rien n’est envoyé', async () => {
    for (const statut of [StatutKyc.EN_ATTENTE, StatutKyc.VERIFIE]) {
      dossierActif = { id: 1, statut };
      await expect(
        service.soumettre(5, dossierValide(), photosCompletes()),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    expect(stockage.fichiers.size).toBe(0);
  });

  it('stockage en panne : 503, aucun dossier en base', async () => {
    stockage.enPanne = true;
    await expect(
      service.soumettre(5, dossierValide(), photosCompletes()),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(enregistres.dossiers).toHaveLength(0);
  });

  it('stockage pas encore configuré : 503 avec son propre message', async () => {
    const nonConfigure = new KycService(
      {
        findOne: jest.fn().mockResolvedValue(null),
      } as unknown as Repository<DossierKyc>,
      new StockageNonConfigure(),
      {} as PlafondRetraitKycService,
      {} as NotificationService,
    );
    await expect(
      nonConfigure.soumettre(5, dossierValide(), photosCompletes()),
    ).rejects.toThrow("n'est pas encore configuré");
  });
});
