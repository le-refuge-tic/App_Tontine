import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Décision de Pédro (21-22/12/2026) : pas de pénalité sur un retrait de
 * cotisation anticipé (cycle en cours non bouclé). La migration
 * 1795800000000 crée ce paramètre à 5 : sans celle-ci, chaque remise à zéro
 * de la base le remettait à 5.
 *
 * Ne touche la valeur que si elle vaut encore 5 (valeur d'origine) : un
 * taux choisi par l'administrateur n'est jamais écrasé. Le paramètre est
 * conservé : si la règle change, il suffit de modifier sa valeur.
 */
export class PenaliteRetraitCotisationZero1797100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "parametres_systeme"
       SET "valeur" = '0'
       WHERE "cle" = 'penalite_retrait_cotisation' AND "valeur" = '5'`,
    );
    await queryRunner.query(
      `UPDATE "parametres_systeme"
       SET "description" = 'Pénalité (%) sur un retrait anticipé (cycle en cours non bouclé). 0 = aucune pénalité'
       WHERE "cle" = 'penalite_retrait_cotisation'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "parametres_systeme"
       SET "valeur" = '5'
       WHERE "cle" = 'penalite_retrait_cotisation' AND "valeur" = '0'`,
    );
  }
}
