import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Journalisation des suppressions admin : une suppression ne vise pas
 * toujours un membre (ex. un paramètre système). On rend `membre_cible_id`
 * facultatif et on enregistre l'entité supprimée et son identifiant.
 */
export class JournalSuppressions1796100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "actions_admin" ALTER COLUMN "membre_cible_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "actions_admin" ADD COLUMN IF NOT EXISTS "entite" character varying(50)`,
    );
    await queryRunner.query(
      `ALTER TABLE "actions_admin" ADD COLUMN IF NOT EXISTS "entite_id" character varying(100)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "actions_admin" DROP COLUMN IF EXISTS "entite_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "actions_admin" DROP COLUMN IF EXISTS "entite"`,
    );
    // Lignes sans membre visé (suppressions) : impossibles à garder en NOT NULL.
    await queryRunner.query(
      `DELETE FROM "actions_admin" WHERE "membre_cible_id" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "actions_admin" ALTER COLUMN "membre_cible_id" SET NOT NULL`,
    );
  }
}
