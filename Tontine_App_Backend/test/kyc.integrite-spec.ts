/**
 * Vérification d'identité (KYC) sur une VRAIE base PostgreSQL jetable : migration,
 * un seul dossier actif par membre, décision de l'admin, journal, plafond des
 * retraits cumulé sur 30 jours. Même base et même commande que
 * `depots.integrite-spec.ts`.
 */
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import {
  StatutTransaction,
  TypeNotification,
  TypeTransaction,
} from '../src/common/enums';
import { ActionAdmin } from '../src/admin/entities/action-admin.entity';
import {
  DossierKyc,
  StatutKyc,
  TypePieceIdentite,
} from '../src/kyc/entities/dossier-kyc.entity';
import { TypePhotoKyc } from '../src/kyc/entities/piece-kyc.entity';
import { KycService } from '../src/kyc/kyc.service';
import { PlafondRetraitKycService } from '../src/kyc/plafond-retrait-kyc.service';
import { StockageMemoireFaux } from '../src/kyc/stockage/stockage-memoire.faux';
import { Notification } from '../src/notification/entities/notification.entity';
import { NotificationService } from '../src/notification/notification.service';
import { ParametreSysteme } from '../src/parametre-systeme/entities/parametre-systeme.entity';
import { ParametreSystemeService } from '../src/parametre-systeme/parametre-systeme.service';
import { Transaction } from '../src/transaction/entities/transaction.entity';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 7, 7, 7]);
const photo = () => [
  { buffer: JPEG, size: JPEG.length } as Express.Multer.File,
];
const dossier = {
  nomComplet: 'Akouavi Test',
  dateNaissance: '1991-02-03',
  adresse: 'Porto-Novo',
  typePiece: TypePieceIdentite.CARTE_IDENTITE,
  numeroPiece: 'X123',
};

describe('KYC (PostgreSQL)', () => {
  let ds: DataSource;
  let kyc: KycService;
  let plafond: PlafondRetraitKycService;
  let adminId: number;
  let compteur = 0;

  async function creerMembre(nom: string): Promise<number> {
    compteur += 1;
    const lignes: { id: number }[] = await ds.query(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ($1, $2, 'x', 'BJ') RETURNING id`,
      [nom, `kyc${Date.now()}${compteur}`],
    );
    return lignes[0].id;
  }

  async function retrait(
    membreId: number,
    montant: number,
    statut: StatutTransaction,
    ilYaJours = 0,
  ): Promise<void> {
    compteur += 1;
    const repo = ds.getRepository(Transaction);
    const tx = await repo.save(
      repo.create({
        type: TypeTransaction.RETRAIT,
        montant,
        referenceUnique: `KYC-${Date.now()}-${compteur}`,
        statut,
        membre: { id: membreId },
      }),
    );
    await ds.query(
      `UPDATE transactions SET date_operation = now() - make_interval(days => $1) WHERE id = $2`,
      [ilYaJours, tx.id],
    );
  }

  const envoyer = (membreId: number) =>
    kyc.soumettre(membreId, dossier, {
      recto: photo(),
      verso: photo(),
      selfie: photo(),
    });

  beforeAll(async () => {
    ds = new DataSource({
      ...buildDataSourceOptions({
        host: '127.0.0.1',
        port: 55432,
        user: 'postgres',
        password: 'test',
        database: 'tontine_test',
      }),
      migrations: [__dirname + '/../src/database/migrations/*.ts'],
    });
    await ds.initialize();
    await ds.runMigrations();
    // Valeurs attendues par ces tests (la base jetable peut avoir été modifiée).
    await ds.query(
      `UPDATE parametres_systeme SET valeur = '100000' WHERE cle = 'plafond_retrait_sans_kyc'`,
    );
    await ds.query(
      `UPDATE parametres_systeme SET valeur = '30' WHERE cle = 'duree_plafond_retrait_sans_kyc_jours'`,
    );
    plafond = new PlafondRetraitKycService(
      new ParametreSystemeService(ds.getRepository(ParametreSysteme)),
    );
    kyc = new KycService(
      ds.getRepository(DossierKyc),
      new StockageMemoireFaux(),
      plafond,
      new NotificationService(ds.getRepository(Notification)),
    );
    adminId = await creerMembre('Admin KYC');
  });

  afterAll(() => ds.destroy());

  it('envoi : dossier en attente, puis 409 au deuxième envoi', async () => {
    const membreId = await creerMembre('Envoi');
    const etat = await envoyer(membreId);
    expect(etat.statut).toBe(StatutKyc.EN_ATTENTE);
    expect(etat.plafond.sansPlafond).toBe(false);
    await expect(envoyer(membreId)).rejects.toBeInstanceOf(ConflictException);
  });

  it('la base refuse un 2e dossier actif, même sans passer par le service', async () => {
    const membreId = await creerMembre('Index');
    await envoyer(membreId);
    const erreur = await ds
      .getRepository(DossierKyc)
      .save({
        ...dossier,
        membre: { id: membreId },
        statut: StatutKyc.EN_ATTENTE,
      })
      .catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(QueryFailedError);
    expect(
      (erreur as QueryFailedError & { driverError: { code: string } })
        .driverError.code,
    ).toBe('23505');
  });

  it('admin : liste, détail sans clé de stockage, photo journalisée', async () => {
    const membreId = await creerMembre('Liste');
    const { dossierId } = await envoyer(membreId);

    const page = await kyc.lister({
      statut: StatutKyc.EN_ATTENTE,
      page: 1,
      limite: 100,
    });
    expect(page.elements.map((d) => d.id)).toContain(dossierId);
    const ligne = page.elements.find((d) => d.id === dossierId)!;
    expect(ligne.membre).toMatchObject({
      id: membreId,
      nom: 'Liste',
      codePays: 'BJ',
    });

    const { dossier: detail } = await kyc.detail(dossierId!);
    expect(detail.pieces.map((p) => p.type).sort()).toEqual([
      'recto',
      'selfie',
      'verso',
    ]);
    expect(JSON.stringify(detail)).not.toContain('kyc/');

    const lue = await kyc.lirePhoto(adminId, dossierId!, TypePhotoKyc.SELFIE);
    expect(lue).toEqual({ contenu: JPEG, typeMime: 'image/jpeg' });
    const journal = await ds.getRepository(ActionAdmin).findOne({
      where: { entite: 'dossier_kyc', entiteId: String(dossierId) },
      relations: { admin: true, membreCible: true },
    });
    expect(journal).toMatchObject({
      action: 'consulter_photo_kyc',
      admin: { id: adminId },
      membreCible: { id: membreId },
      details: { photo: 'selfie' },
    });
  });

  it('refus puis nouvel envoi puis validation : statuts, admin, journal, notifications', async () => {
    const membreId = await creerMembre('Decision');
    const premier = await envoyer(membreId);

    await kyc.refuser(adminId, premier.dossierId!, 'Photo floue');
    let etat = await kyc.etatMembre(membreId);
    expect(etat).toMatchObject({
      statut: StatutKyc.REFUSE,
      motifRefus: 'Photo floue',
    });
    await expect(
      kyc.valider(adminId, premier.dossierId!),
    ).rejects.toBeInstanceOf(ConflictException);

    const second = await envoyer(membreId);
    const { dossier: valide, historique } = await kyc.valider(
      adminId,
      second.dossierId!,
    );
    expect(valide).toMatchObject({
      statut: StatutKyc.VERIFIE,
      decidePar: { id: adminId, nom: 'Admin KYC' },
    });
    expect(valide.decideLe).toBeInstanceOf(Date);
    expect(historique).toEqual([
      expect.objectContaining({
        id: premier.dossierId,
        statut: StatutKyc.REFUSE,
      }),
    ]);
    etat = await kyc.etatMembre(membreId);
    expect(etat.statut).toBe(StatutKyc.VERIFIE);
    expect(etat.plafond.sansPlafond).toBe(true);

    const actions = await ds.getRepository(ActionAdmin).find({
      where: { membreCible: { id: membreId } },
      order: { id: 'ASC' },
    });
    expect(actions.map((a) => a.action)).toEqual([
      'refuser_kyc',
      'valider_kyc',
    ]);
    expect(actions[0].details).toEqual({ motif: 'Photo floue' });
    const notifications = await ds.getRepository(Notification).find({
      where: { membre: { id: membreId } },
      order: { id: 'ASC' },
    });
    expect(notifications.map((n) => n.type)).toEqual([
      TypeNotification.KYC_REFUSE,
      TypeNotification.KYC_VERIFIE,
    ]);
  });

  it('plafond : cumul sur 30 jours, retraits échoués et anciens non comptés', async () => {
    const membreId = await creerMembre('Plafond');
    await retrait(membreId, 60_000, StatutTransaction.REUSSI, 2);
    await retrait(membreId, 30_000, StatutTransaction.ECHOUE, 1);
    await retrait(membreId, 50_000, StatutTransaction.REUSSI, 40);

    const situation = await plafond.situation(ds.manager, membreId);
    expect(situation).toMatchObject({
      dejaRetire: 60_000,
      resteSansKyc: 40_000,
    });
    await expect(
      plafond.verifier(ds.manager, membreId, 40_000),
    ).resolves.toBeUndefined();
    await expect(
      plafond.verifier(ds.manager, membreId, 40_001),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Un retrait en attente compte aussi.
    await retrait(membreId, 40_000, StatutTransaction.EN_ATTENTE);
    await expect(
      plafond.verifier(ds.manager, membreId, 1),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
