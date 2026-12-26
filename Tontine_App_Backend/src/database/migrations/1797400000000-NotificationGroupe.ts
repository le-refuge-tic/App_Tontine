import { MigrationInterface, QueryRunner } from 'typeorm';

/** Groupe concerné par une notification : l'app ouvre le bon écran au toucher. */
export class NotificationGroupe1797400000000 implements MigrationInterface {
  name = 'NotificationGroupe1797400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "notifications"
        ADD "groupe_id" integer,
        ADD CONSTRAINT "FK_notifications_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN "groupe_id"`,
    );
  }
}
