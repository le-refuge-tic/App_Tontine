import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Module admin minimal : journal des actions d'administration
 * (déblocage, réinitialisations, changements de statut).
 */
export class AjoutActionsAdmin1796000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "actions_admin" (
        "id" SERIAL NOT NULL,
        "admin_id" integer NOT NULL,
        "membre_cible_id" integer NOT NULL,
        "action" character varying(50) NOT NULL,
        "details" jsonb,
        "date_action" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_actions_admin" PRIMARY KEY ("id"),
        CONSTRAINT "FK_actions_admin_admin" FOREIGN KEY ("admin_id") REFERENCES "membres"("id"),
        CONSTRAINT "FK_actions_admin_membre_cible" FOREIGN KEY ("membre_cible_id") REFERENCES "membres"("id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_actions_admin_membre_cible" ON "actions_admin" ("membre_cible_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "actions_admin"`);
  }
}
