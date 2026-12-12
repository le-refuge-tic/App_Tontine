import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AcceptationDocument } from './entities/acceptation-document.entity';
import { DocumentLegal, TypeDocumentLegal } from './types-document';
import { VersionsAccepteesDto } from './dto/versions-acceptees.dto';
import { CGU } from './textes/cgu';
import { CONFIDENTIALITE } from './textes/confidentialite';

/** Textes en vigueur, dans l'ordre d'affichage. */
const DOCUMENTS: readonly DocumentLegal[] = [CGU, CONFIDENTIALITE];

/**
 * Textes légaux (CGU, politique de confidentialité) et acceptations des
 * membres. Les textes sont dans le code (`textes/`) : les changer demande un
 * redéploiement du serveur, pas une nouvelle version de l'application.
 */
@Injectable()
export class DocumentsLegauxService {
  constructor(
    @InjectRepository(AcceptationDocument)
    private readonly acceptationRepo: Repository<AcceptationDocument>,
  ) {}

  /** Textes en vigueur (route publique). */
  lister(): readonly DocumentLegal[] {
    return DOCUMENTS;
  }

  /** Version en cours d'un texte. */
  versionEnCours(type: TypeDocumentLegal): string {
    const document = DOCUMENTS.find((d) => d.type === type);
    if (!document) {
      throw new Error(`Texte légal inconnu : « ${type} ».`);
    }
    return document.version;
  }

  /**
   * Vérifie que le membre a accepté les versions en cours (400 sinon : les
   * textes ont changé depuis qu'il les a ouverts).
   */
  verifierVersions(dto: VersionsAccepteesDto): void {
    const aJour =
      dto.versionCgu === this.versionEnCours(TypeDocumentLegal.CGU) &&
      dto.versionConfidentialite ===
        this.versionEnCours(TypeDocumentLegal.CONFIDENTIALITE);
    if (!aJour) {
      throw new BadRequestException(
        'Les conditions ont changé. Relis-les puis accepte-les de nouveau.',
      );
    }
  }

  /**
   * Enregistre l'acceptation des versions en cours, dans la transaction
   * fournie (ex. celle de l'inscription). Une version déjà acceptée n'est pas
   * enregistrée deux fois.
   */
  async enregistrerAcceptations(
    manager: EntityManager,
    membreId: number,
  ): Promise<void> {
    const repo = manager.getRepository(AcceptationDocument);
    for (const document of DOCUMENTS) {
      const deja = await repo.findOneBy({
        membreId,
        type: document.type,
        version: document.version,
      });
      if (!deja) {
        await repo.save(
          repo.create({
            membreId,
            type: document.type,
            version: document.version,
          }),
        );
      }
    }
  }

  /** Accepte les versions en cours pour un membre déjà inscrit. */
  async accepter(membreId: number, dto: VersionsAccepteesDto): Promise<void> {
    this.verifierVersions(dto);
    await this.acceptationRepo.manager.transaction((manager) =>
      this.enregistrerAcceptations(manager, membreId),
    );
  }

  /** Textes dont le membre n'a pas accepté la version en cours. */
  async documentsAAccepter(membreId: number): Promise<TypeDocumentLegal[]> {
    const acceptations = await this.acceptationRepo.find({
      where: { membreId },
    });
    return DOCUMENTS.filter(
      (d) =>
        !acceptations.some(
          (a) => a.type === String(d.type) && a.version === d.version,
        ),
    ).map((d) => d.type);
  }
}
