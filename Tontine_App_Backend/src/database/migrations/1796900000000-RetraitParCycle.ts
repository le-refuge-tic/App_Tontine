import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Retrait de cotisation par cycle (décisions du 17-18/12/2026) :
 * 1. `transactions.cycle_id` : cycle choisi pour un retrait de cotisation.
 * 2. `cycles.ferme_le` : jour où un retrait a fermé le cycle en cours (le
 *    score ne compte la régularité que jusqu'à ce jour).
 * 3. `transactions.montant_penalise` supprimée : la pénalité porte désormais
 *    sur le cycle choisi, plus sur une part de l'argent.
 *
 * Les anciens retraits n'ont pas de cycle : la base est remise à zéro avant
 * cette migration (accord de Pédro du 18/12/2026).
 */
export class RetraitParCycle1796900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD COLUMN "cycle_id" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "FK_transactions_cycle" FOREIGN KEY ("cycle_id") REFERENCES "cycles"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_cycle" ON "transactions" ("cycle_id")`,
    );
    await queryRunner.query(`ALTER TABLE "cycles" ADD COLUMN "ferme_le" date`);
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "montant_penalise"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD "montant_penalise" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(`ALTER TABLE "cycles" DROP COLUMN "ferme_le"`);
    await queryRunner.query(`DROP INDEX "idx_transaction_cycle"`);
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "FK_transactions_cycle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "cycle_id"`,
    );
  }
}
