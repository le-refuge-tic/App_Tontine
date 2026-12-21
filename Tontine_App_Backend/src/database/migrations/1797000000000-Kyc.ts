import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Vérification d'identité (KYC), décisions du 21/12/2026 :
 * 1. Tables `dossiers_kyc` (texte du dossier, décision de l'admin) et
 *    `pieces_kyc` (clé des photos dans le stockage externe : jamais les
 *    photos elles-mêmes).
 * 2. Au plus un dossier `en_attente` ou `verifie` par membre (index partiel).
 * 3. Notifications `kyc_verifie` et `kyc_refuse`.
 * 4. Paramètres du plafond des retraits sans KYC (100 000 sur 30 jours).
 *
 * Note : `ALTER TYPE ... ADD VALUE` est irréversible dans PostgreSQL ; le
 * `down` laisse ces deux valeurs, sans effet.
 */
export class Kyc1797000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."dossiers_kyc_statut_enum" AS ENUM ('en_attente', 'verifie', 'refuse')`,
    );
    await queryRunner.query(`
      CREATE TABLE "dossiers_kyc" (
        "id" SERIAL NOT NULL,
        "membre_id" integer NOT NULL,
        "statut" "public"."dossiers_kyc_statut_enum" NOT NULL DEFAULT 'en_attente',
        "nom_complet" character varying(150) NOT NULL,
        "date_naissance" date NOT NULL,
        "adresse" character varying(255) NOT NULL,
        "type_piece" character varying(30) NOT NULL,
        "numero_piece" character varying(50) NOT NULL,
        "motif_refus" text,
        "soumis_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "decide_le" TIMESTAMP WITH TIME ZONE,
        "decide_par_id" integer,
        CONSTRAINT "PK_dossiers_kyc" PRIMARY KEY ("id"),
        CONSTRAINT "FK_dossiers_kyc_membre" FOREIGN KEY ("membre_id") REFERENCES "membres"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_dossiers_kyc_decide_par" FOREIGN KEY ("decide_par_id") REFERENCES "membres"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_dossiers_kyc_membre" ON "dossiers_kyc" ("membre_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_dossier_kyc_actif" ON "dossiers_kyc" ("membre_id") WHERE "statut" IN ('en_attente', 'verifie')`,
    );
    await queryRunner.query(`
      CREATE TABLE "pieces_kyc" (
        "id" SERIAL NOT NULL,
        "dossier_id" integer NOT NULL,
        "type" character varying(10) NOT NULL,
        "cle_stockage" character varying(255) NOT NULL,
        "type_mime" character varying(50) NOT NULL,
        "taille" integer NOT NULL,
        "cree_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pieces_kyc" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_piece_kyc_dossier_type" UNIQUE ("dossier_id", "type"),
        CONSTRAINT "FK_pieces_kyc_dossier" FOREIGN KEY ("dossier_id") REFERENCES "dossiers_kyc"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_type_enum" ADD VALUE IF NOT EXISTS 'kyc_verifie'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_type_enum" ADD VALUE IF NOT EXISTS 'kyc_refuse'`,
    );
    await queryRunner.query(`
      INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
        ('plafond_retrait_sans_kyc', '100000', 'Retraits permis sans KYC vérifié : total sur la durée (cotisation et projets ; devise du pays)'),
        ('duree_plafond_retrait_sans_kyc_jours', '30', 'Durée (jours glissants) sur laquelle le plafond sans KYC est compté')
      ON CONFLICT ("cle") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE "cle" IN ('plafond_retrait_sans_kyc', 'duree_plafond_retrait_sans_kyc_jours')`,
    );
    await queryRunner.query(`DROP TABLE "pieces_kyc"`);
    await queryRunner.query(`DROP TABLE "dossiers_kyc"`);
    await queryRunner.query(`DROP TYPE "public"."dossiers_kyc_statut_enum"`);
  }
}
