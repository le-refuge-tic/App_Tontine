import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Décision de M. Roland (03/12/2026) : un retrait de cotisation à terme
 * (dernier jour du cycle ou après) ne subit **aucune retenue** ; seul le fonds
 * de caisse reste acquis à l'application. La pénalité de 5 % ne s'applique
 * qu'avant la fin du cycle.
 *
 * Le paramètre est conservé (à 0) plutôt que supprimé : si la règle change,
 * il suffira de modifier sa valeur.
 */
export class RetraitCotisationATermeSansRetenue1795900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "parametres_systeme"
       SET "valeur" = '0',
           "description" = 'Retenue (%) sur un retrait de cotisation à terme (dernier jour du cycle ou après). 0 = aucune retenue (décision M. Roland)'
       WHERE "cle" = 'retenue_retrait_cotisation'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "parametres_systeme"
       SET "valeur" = '2.75',
           "description" = 'Retenue (%) sur un retrait de cotisation à terme (dernier jour du cycle ou après)'
       WHERE "cle" = 'retenue_retrait_cotisation'`,
    );
  }
}
