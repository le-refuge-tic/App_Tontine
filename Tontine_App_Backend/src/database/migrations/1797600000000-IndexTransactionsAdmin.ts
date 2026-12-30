import { MigrationInterface, QueryRunner } from 'typeorm';

/** Index des listes du site admin : par date, et par statut puis date. */
export class IndexTransactionsAdmin1797600000000 implements MigrationInterface {
  name = 'IndexTransactionsAdmin1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_date" ON "transactions" ("date_operation", "id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_statut_date" ON "transactions" ("statut", "date_operation")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."idx_transaction_statut_date"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_transaction_date"`);
  }
}
