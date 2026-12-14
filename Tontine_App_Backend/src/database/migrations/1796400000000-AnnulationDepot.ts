import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Annulation d'un dépôt par le membre : statut de transaction `annule`, et
 * notification `depot_confirme` quand un paiement arrive après une annulation
 * ou un refus.
 *
 * `ALTER TYPE ... ADD VALUE` est irréversible dans PostgreSQL : pas de retour
 * en arrière (les valeurs en trop ne gênent pas l'ancien code).
 */
export class AnnulationDepot1796400000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "transactions_statut_enum" ADD VALUE IF NOT EXISTS 'annule'`,
    );
    await queryRunner.query(
      `ALTER TYPE "notifications_type_enum" ADD VALUE IF NOT EXISTS 'depot_confirme'`,
    );
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Voir le commentaire de la classe.
  }
}
