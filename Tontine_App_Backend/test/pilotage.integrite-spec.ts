/**
 * Accueil du site admin (« À traiter », activité), sur une VRAIE base PostgreSQL
 * jetable. Même base et même commande que `depots.integrite-spec.ts`. La base
 * garde les données des autres tests : on compare avant et après.
 */
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AdminService } from '../src/admin/admin.service';
import { JOURS_ACTIVITE, PilotageService } from '../src/admin/pilotage.service';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import type { JetonRafraichissementService } from '../src/jeton-rafraichissement/jeton-rafraichissement.service';
import { Membre } from '../src/membre/entities/membre.entity';
import { Transaction } from '../src/transaction/entities/transaction.entity';

describe('Pilotage du site admin (PostgreSQL)', () => {
  let ds: DataSource;
  let pilotage: PilotageService;
  let admin: AdminService;
  let compteur = 0;

  async function creerMembre(): Promise<number> {
    compteur += 1;
    const [{ id }] = await ds.query<{ id: number }[]>(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ('Pilote', $1, 'x', 'BJ') RETURNING id`,
      [`pil${Date.now()}${compteur}`],
    );
    return id;
  }

  async function creerTransaction(
    membreId: number,
    type: string,
    statut: string,
    montant: number,
    age: string,
  ): Promise<void> {
    compteur += 1;
    await ds.query(
      `INSERT INTO transactions (type, statut, montant, reference_unique, membre_id, date_operation)
       VALUES ($1, $2, $3, $4, $5, now() - $6::interval)`,
      [type, statut, montant, `pil-${Date.now()}-${compteur}`, membreId, age],
    );
  }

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
    pilotage = new PilotageService(ds.getRepository(Membre));
    admin = new AdminService(
      ds.getRepository(Membre),
      ds.getRepository(Transaction),
      {} as JetonRafraichissementService,
      new ConfigService(),
    );
  });

  afterAll(() => ds.destroy());

  it('à traiter : retraits de plus d’une heure, comptes bloqués, dossiers KYC', async () => {
    const avant = await pilotage.aTraiter();
    const id = await creerMembre();
    await creerTransaction(id, 'retrait', 'en_attente', 700, '2 hours');
    // Pas comptés : trop récent, déjà réussi, dépôt.
    await creerTransaction(id, 'retrait', 'en_attente', 10, '10 minutes');
    await creerTransaction(id, 'retrait', 'reussi', 10, '2 hours');
    await creerTransaction(id, 'depot', 'en_attente', 10, '2 hours');
    await ds.query(
      `UPDATE membres SET code_retrait_bloque_jusqua = now() + INTERVAL '1 hour' WHERE id = $1`,
      [id],
    );
    // Blocage déjà fini, puis compte clôturé : pas comptés.
    await ds.query(
      `UPDATE membres SET connexion_bloquee_jusqua = now() - INTERVAL '1 hour' WHERE id = $1`,
      [await creerMembre()],
    );
    await ds.query(
      `UPDATE membres SET statut = 'cloture', connexion_bloquee_jusqua = now() + INTERVAL '1 hour' WHERE id = $1`,
      [await creerMembre()],
    );
    await ds.query(
      `INSERT INTO dossiers_kyc (membre_id, nom_complet, date_naissance, adresse, type_piece, numero_piece)
       VALUES ($1, 'Pilote', '1990-01-01', 'Cotonou', 'passeport', 'X1')`,
      [id],
    );

    expect(await pilotage.aTraiter()).toEqual({
      kyc: avant.kyc + 1,
      retraitsLents: {
        nombre: avant.retraitsLents.nombre + 1,
        montant: avant.retraitsLents.montant + 700,
      },
      comptesBloques: avant.comptesBloques + 1,
      groupesEnRetard: avant.groupesEnRetard,
    });

    // La liste ouverte par le lien contient exactement les comptes comptés.
    const liste = await admin.listerMembres({
      page: 1,
      limite: 100,
      bloque: 'oui',
    });
    expect(liste.total).toBe(avant.comptesBloques + 1);
    expect(liste.elements.map((m) => m.id)).toContain(id);
  });

  it('activité : 30 jours, opérations réussies seulement, période d’avant à part', async () => {
    const avant = await pilotage.activite();
    const id = await creerMembre();
    await creerTransaction(id, 'depot', 'reussi', 1500, '0 seconds');
    await creerTransaction(id, 'retrait', 'reussi', 400, '3 days');
    await creerTransaction(id, 'depot', 'echoue', 9999, '3 days');
    await creerTransaction(id, 'depot', 'reussi', 250, '40 days');
    await creerTransaction(id, 'depot', 'reussi', 8888, '90 days');

    const apres = await pilotage.activite();
    expect(apres.jours).toHaveLength(JOURS_ACTIVITE);
    expect(apres.total).toEqual({
      depots: avant.total.depots + 1500,
      retraits: avant.total.retraits + 400,
      inscriptions: avant.total.inscriptions + 1,
    });
    expect(apres.precedent.depots).toBe(avant.precedent.depots + 250);
    expect(apres.jours.at(-1)!.depots).toBe(avant.jours.at(-1)!.depots + 1500);
    const jours = apres.jours.map((j) => j.jour);
    expect([...jours].sort()).toEqual(jours);
    expect(new Set(jours).size).toBe(JOURS_ACTIVITE);
  });

  it('tableau de bord et fiche : lectures en parallèle', async () => {
    const t = await admin.tableauDeBord();
    expect(t.membres.actif).toBeGreaterThan(0);
    expect(t.transactionsEnAttente.nombre).toBeGreaterThan(0);
    const fiche = await admin.ficheMembre(await creerMembre());
    expect(fiche.cycleEnCours).toBeNull();
    expect(fiche.avancementCycle).toBeNull();
    expect(fiche.kyc.statut).toBe('a_faire');
  });
});
