/**
 * Pays et moyens de paiement, sur une VRAIE base PostgreSQL jetable. Même base
 * et même commande que `depots.integrite-spec.ts`. Le Sénégal (fermé, sans
 * retrait) sert aux essais ; il est remis dans son état de départ à la fin.
 */
import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ActionAdmin } from '../src/admin/entities/action-admin.entity';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import { Membre } from '../src/membre/entities/membre.entity';
import { MoyenPaiement } from '../src/pays/entities/moyen-paiement.entity';
import { Pays } from '../src/pays/entities/pays.entity';
import { PaysService } from '../src/pays/pays.service';

describe('Pays et moyens de paiement (PostgreSQL)', () => {
  let ds: DataSource;
  let service: PaysService;
  let membreId: number;
  let moyenA: number;
  let moyenB: number;

  const codes = async () => (await service.listerPublics()).map((p) => p.code);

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
    service = new PaysService(
      ds.getRepository(Pays),
      ds.getRepository(MoyenPaiement),
      ds.getRepository(Membre),
    );
    [{ id: membreId }] = await ds.query<{ id: number }[]>(
      `INSERT INTO membres (nom, phone, password, code_pays, statut)
       VALUES ('Pays', $1, 'x', 'SN', 'cloture') RETURNING id`,
      [`pays${Date.now()}`],
    );
    const creer = async (code: string, ordre: number) => {
      const [{ id }] = await ds.query<{ id: number }[]>(
        `INSERT INTO moyens_paiement (code_pays, fournisseur, code, libelle, collecte, retrait, ordre)
         VALUES ('SN', 'fedapay', $1, $1, true, true, $2) RETURNING id`,
        [code, ordre],
      );
      return id;
    };
    moyenA = await creer('essai_a', 9);
    moyenB = await creer('essai_b', 8);
  });

  afterAll(async () => {
    await ds.query(`UPDATE pays SET actif = false WHERE code = 'SN'`);
    await ds.query(`DELETE FROM moyens_paiement WHERE code LIKE 'essai_%'`);
    await ds.query(`UPDATE membres SET statut = 'cloture' WHERE id = $1`, [
      membreId,
    ]);
    await ds.destroy();
  });

  it('pays fermé : proposé à la connexion seulement s’il a un compte non clôturé', async () => {
    expect(await codes()).not.toContain('SN');
    await ds.query(`UPDATE membres SET statut = 'suspendu' WHERE id = $1`, [
      membreId,
    ]);
    const liste = await service.listerPublics();
    // Après les pays ouverts : jamais présélectionné à l'inscription.
    expect(liste.at(-1)).toMatchObject({ code: 'SN', actif: false });
    expect(liste.at(-1)!.moyensPaiement!.map((m) => m.ordre)).toEqual([
      1, 8, 9,
    ]);
    await expect(service.trouverActif('SN')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.trouver('SN')).resolves.toBeDefined();
  });

  it('admin : tous les pays, avec le nombre de membres', async () => {
    const [{ nombre }] = await ds.query<{ nombre: string }[]>(
      `SELECT COUNT(*) AS nombre FROM membres WHERE code_pays = 'SN' AND role = 'membre' AND statut <> 'cloture'`,
    );
    const liste = await service.listerPourAdmin();
    expect(liste).toHaveLength(5);
    expect(liste.find((p) => p.code === 'SN')!.nombreMembres).toBe(
      Number(nombre),
    );
    expect(liste.find((p) => p.code === 'NE')!.nombreMembres).toBe(0);
  });

  it('deux coupures en même temps : il reste toujours un moyen de retrait', async () => {
    const resultats = await Promise.allSettled([
      service.modifierMoyenPaiement(membreId, moyenA, { retrait: false }),
      service.modifierMoyenPaiement(membreId, moyenB, { actif: false }),
    ]);
    expect(resultats.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(
      await ds.getRepository(MoyenPaiement).countBy({
        codePays: 'SN',
        actif: true,
        retrait: true,
      }),
    ).toBe(1);
  });

  it('ouvrir puis fermer : journalisé avec le nom', async () => {
    await service.modifierPays(membreId, 'sn', { actif: true });
    expect((await service.trouverActif('SN')).nom).toBe('Sénégal');
    await service.modifierPays(membreId, 'SN', { actif: false });
    const journal = await ds.getRepository(ActionAdmin).find({
      where: { admin: { id: membreId }, entite: 'pays' },
      order: { id: 'ASC' },
    });
    expect(journal.map((a) => a.details)).toEqual([
      { nom: 'Sénégal', avant: { actif: false }, apres: { actif: true } },
      { nom: 'Sénégal', avant: { actif: true }, apres: { actif: false } },
    ]);
  });
});
