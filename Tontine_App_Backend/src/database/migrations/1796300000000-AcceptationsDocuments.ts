import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Acceptation des textes légaux (CGU, politique de confidentialité) :
 * une ligne par membre, texte et version acceptée, avec la date. Historique
 * jamais modifié (preuve d'acceptation).
 */
export class AcceptationsDocuments1796300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "acceptations_documents" (
        "id" SERIAL NOT NULL,
        "membre_id" integer NOT NULL,
        "type" character varying(30) NOT NULL,
        "version" character varying(20) NOT NULL,
        "accepte_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_acceptations_documents" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_acceptation_membre_type_version" UNIQUE ("membre_id", "type", "version"),
        CONSTRAINT "FK_acceptations_documents_membre" FOREIGN KEY ("membre_id") REFERENCES "membres"("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "acceptations_documents"`);
  }
}
