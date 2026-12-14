import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Clé d'idempotence des dépôts : la même demande envoyée deux fois par
 * l'application (réponse perdue, serveur qui se réveille) ne peut créer qu'un
 * seul dépôt. L'unicité est garantie par la base.
 */
export class CleIdempotenceDepot1796500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "cle_idempotence" character varying(64)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "idx_transaction_membre_cle" ON "transactions" ("membre_id", "cle_idempotence") WHERE "cle_idempotence" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_transaction_membre_cle"`);
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "cle_idempotence"`,
    );
  }
}
