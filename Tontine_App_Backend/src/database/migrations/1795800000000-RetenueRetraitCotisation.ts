import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Pénalité / retenue sur les retraits de cotisation (décision de M. Roland,
 * 02/12/2026) : 5 % avant le dernier jour du cycle, 2,75 % à terme.
 *
 * - Nouveaux types d'écriture `penalite_cotisation` et `retenue_cotisation`
 *   (distincts de `penalite`, qui est compté dans le solde épargne).
 * - Nouvelle source de caisse `retenue_cotisation`.
 * - Colonnes de `transactions` qui figent la retenue au moment de la demande.
 * - Paramètres système des deux taux.
 */
export class RetenueRetraitCotisation1795800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE ecritures_comptables_type_enum ADD VALUE IF NOT EXISTS 'penalite_cotisation'`,
    );
    await queryRunner.query(
      `ALTER TYPE ecritures_comptables_type_enum ADD VALUE IF NOT EXISTS 'retenue_cotisation'`,
    );
    await queryRunner.query(
      `ALTER TYPE caisse_application_source_enum ADD VALUE IF NOT EXISTS 'retenue_cotisation'`,
    );

    await queryRunner.query(
      `ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "montant_retenu" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "taux_retenue" numeric(5,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "est_anticipe" boolean`,
    );

    await queryRunner.query(
      `INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
       ('penalite_retrait_cotisation', '5', 'Pénalité (%) sur un retrait de cotisation avant le dernier jour du cycle'),
       ('retenue_retrait_cotisation', '2.75', 'Retenue (%) sur un retrait de cotisation à terme (dernier jour du cycle ou après)')
       ON CONFLICT ("cle") DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE "cle" IN ('penalite_retrait_cotisation', 'retenue_retrait_cotisation')`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN IF EXISTS "est_anticipe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN IF EXISTS "taux_retenue"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN IF EXISTS "montant_retenu"`,
    );
    // ALTER TYPE ... ADD VALUE est irréversible dans PostgreSQL : les valeurs
    // d'enum ajoutées restent (sans effet si plus aucune ligne ne les utilise).
  }
}
