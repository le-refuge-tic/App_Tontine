import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Refonte des cycles (décisions du 14/12/2026) :
 * 1. Statut de cycle `a_venir` (cycle lancé par le membre, qui commence plus tard).
 * 2. `cycles.rappels_envoyes` : rappels « nouveau cycle ? » déjà envoyés.
 * 3. Type de notification `fin_cycle`.
 * 4. `transactions.montant_penalise` : part pénalisée d'un retrait de cotisation.
 * 5. Paramètres des rappels (5 et 2 jours avant la fin du cycle).
 *
 * Note : `ALTER TYPE ... ADD VALUE` est irréversible dans PostgreSQL — le
 * `down` ne retire donc pas les valeurs ajoutées aux types enum.
 */
export class CyclesJourAuJour1796400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."cycles_statut_enum" ADD VALUE IF NOT EXISTS 'a_venir'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_type_enum" ADD VALUE IF NOT EXISTS 'fin_cycle'`,
    );
    await queryRunner.query(
      `ALTER TABLE "cycles" ADD "rappels_envoyes" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "montant_penalise" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(`
      INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
        ('rappel_fin_cycle_1', '5', 'Premier rappel « nouveau cycle ? » : nombre de jours avant la fin du cycle'),
        ('rappel_fin_cycle_2', '2', 'Second rappel « nouveau cycle ? » : nombre de jours avant la fin du cycle')
      ON CONFLICT ("cle") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE "cle" IN ('rappel_fin_cycle_1', 'rappel_fin_cycle_2')`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "montant_penalise"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cycles" DROP COLUMN "rappels_envoyes"`,
    );
  }
}
