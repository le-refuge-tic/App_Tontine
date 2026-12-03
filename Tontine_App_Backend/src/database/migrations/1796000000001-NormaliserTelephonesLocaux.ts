import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Corrige les numéros enregistrés sans indicatif (10 chiffres locaux), en
 * pratique le compte admin créé par l'ancien seed : la connexion normalise
 * toujours vers « 229 + 10 chiffres », ces comptes ne pouvaient donc jamais
 * se connecter. On ajoute l'indicatif du Bénin, seul pays existant à ce jour.
 *
 * Ne touche que les numéros de exactement 10 chiffres, et seulement si le
 * numéro complet n'existe pas déjà (contrainte d'unicité).
 */
export class NormaliserTelephonesLocaux1796000000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "membres" m
       SET "phone" = '229' || m."phone"
       WHERE m."phone" ~ '^[0-9]{10}$'
         AND NOT EXISTS (SELECT 1 FROM "membres" a WHERE a."phone" = '229' || m."phone")`,
    );
  }

  public async down(): Promise<void> {
    // Irréversible volontairement : remettre un format que la connexion
    // ne sait pas lire n'aurait aucun intérêt.
  }
}
