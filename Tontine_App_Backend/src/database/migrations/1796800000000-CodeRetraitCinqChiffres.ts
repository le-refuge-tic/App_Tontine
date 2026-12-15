import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Le code de retrait passe à 5 chiffres exactement (avant : 4 à 6). Les anciens
 * codes sont hachés, donc impossibles à convertir : ils sont effacés, et
 * l'application demande à chaque membre d'en choisir un nouveau.
 * À lancer APRÈS le déploiement du serveur, sinon un membre pourrait encore
 * redéfinir un code à 4 chiffres.
 */
export class CodeRetraitCinqChiffres1796800000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "membres" SET "code_retrait" = NULL, "tentatives_code_retrait_echouees" = 0, "code_retrait_bloque_jusqua" = NULL WHERE "code_retrait" IS NOT NULL`,
    );
  }

  /** Rien à défaire : les anciens codes ne peuvent pas être retrouvés. */
  public async down(): Promise<void> {}
}
