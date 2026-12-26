import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Index sur le membre : ces listes sont lues à chaque ouverture de l'app, et
 * PostgreSQL ne crée pas d'index pour une clé étrangère.
 */
export class IndexParMembre1797500000000 implements MigrationInterface {
  name = 'IndexParMembre1797500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "idx_notification_membre" ON "notifications" ("membre_id", "id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_ecriture_membre_date" ON "ecritures_comptables" ("membre_id", "date")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_membre" ON "transactions" ("membre_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_epargne_membre" ON "epargnes" ("membre_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_epargne_membre"`);
    await queryRunner.query(`DROP INDEX "public"."idx_transaction_membre"`);
    await queryRunner.query(`DROP INDEX "public"."idx_ecriture_membre_date"`);
    await queryRunner.query(`DROP INDEX "public"."idx_notification_membre"`);
  }
}
