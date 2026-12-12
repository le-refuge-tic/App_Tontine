import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsLegauxService } from './documents-legaux.service';
import { AcceptationDocument } from './entities/acceptation-document.entity';
import { TypeDocumentLegal } from './types-document';
import { CGU } from './textes/cgu';
import { CONFIDENTIALITE } from './textes/confidentialite';

const ACCEPTATION_REPO_TOKEN = `${AcceptationDocument.name}Repository`;

describe('DocumentsLegauxService', () => {
  let service: DocumentsLegauxService;

  /** Faux dépôt des acceptations, partagé par le repo et le manager. */
  const repo = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((v: unknown) => v),
    save: jest.fn((v: unknown) => Promise.resolve(v)),
    manager: { transaction: jest.fn() },
  };
  const manager = { getRepository: jest.fn(() => repo) };

  const versionsEnCours = {
    versionCgu: CGU.version,
    versionConfidentialite: CONFIDENTIALITE.version,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.manager.transaction.mockImplementation(
      async (cb: (m: unknown) => unknown) => await cb(manager),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsLegauxService,
        { provide: ACCEPTATION_REPO_TOKEN, useValue: repo },
      ],
    }).compile();
    service = module.get(DocumentsLegauxService);
  });

  it('liste les CGU puis la politique de confidentialité, avec un contenu', () => {
    const documents = service.lister();
    expect(documents.map((d) => d.type)).toEqual([
      TypeDocumentLegal.CGU,
      TypeDocumentLegal.CONFIDENTIALITE,
    ]);
    for (const d of documents) {
      expect(d.version).toBeTruthy();
      expect(d.contenu.length).toBeGreaterThan(100);
    }
  });

  describe('verifierVersions', () => {
    it('accepte les versions en cours', () => {
      expect(() => service.verifierVersions(versionsEnCours)).not.toThrow();
    });

    it('refuse une version périmée (400)', () => {
      expect(() =>
        service.verifierVersions({ ...versionsEnCours, versionCgu: '0' }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.verifierVersions({
          ...versionsEnCours,
          versionConfidentialite: '0',
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('enregistrerAcceptations', () => {
    it('enregistre une ligne par texte', async () => {
      repo.findOneBy.mockResolvedValue(null);

      await service.enregistrerAcceptations(manager as never, 5);

      expect(repo.save).toHaveBeenCalledTimes(2);
      expect(repo.save).toHaveBeenCalledWith({
        membreId: 5,
        type: TypeDocumentLegal.CGU,
        version: CGU.version,
      });
    });

    it("n'enregistre pas deux fois une version déjà acceptée", async () => {
      repo.findOneBy
        .mockResolvedValueOnce({ id: 1 }) // CGU déjà acceptées
        .mockResolvedValueOnce(null);

      await service.enregistrerAcceptations(manager as never, 5);

      expect(repo.save).toHaveBeenCalledTimes(1);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ type: TypeDocumentLegal.CONFIDENTIALITE }),
      );
    });
  });

  describe('accepter', () => {
    it('refuse une version périmée sans rien enregistrer', async () => {
      await expect(
        service.accepter(5, { ...versionsEnCours, versionCgu: '0' }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('enregistre les versions en cours', async () => {
      repo.findOneBy.mockResolvedValue(null);
      await service.accepter(5, versionsEnCours);
      expect(repo.save).toHaveBeenCalledTimes(2);
    });
  });

  describe('documentsAAccepter', () => {
    it('renvoie les deux textes pour un membre sans acceptation', async () => {
      repo.find.mockResolvedValue([]);
      await expect(service.documentsAAccepter(5)).resolves.toEqual([
        TypeDocumentLegal.CGU,
        TypeDocumentLegal.CONFIDENTIALITE,
      ]);
    });

    it('ignore une ancienne version : seule la version en cours compte', async () => {
      repo.find.mockResolvedValue([
        { type: TypeDocumentLegal.CGU, version: CGU.version },
        { type: TypeDocumentLegal.CONFIDENTIALITE, version: 'ancienne' },
      ]);
      await expect(service.documentsAAccepter(5)).resolves.toEqual([
        TypeDocumentLegal.CONFIDENTIALITE,
      ]);
    });
  });
});
