import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tontine de groupe, lot 1 (décisions du 24/12/2026), sans argent :
 * 1. `groupes`, `adhesions_groupe`, `mains_groupe`, `tours_groupe`,
 *    `echeances_groupe`.
 * 2. Paramètres : tailles permises, cotisation minimale, cagnotte maximale
 *    (limite d'un versement FedaPay) et part du groupe par personne.
 */
export class TontineGroupe1797200000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "groupes" (
        "id" SERIAL NOT NULL,
        "nom" character varying(60) NOT NULL,
        "code_invitation" character varying(8) NOT NULL,
        "createur_id" integer NOT NULL,
        "code_pays" character varying(2) NOT NULL,
        "cotisation" integer NOT NULL,
        "nombre_mains" integer NOT NULL,
        "max_mains_par_personne" integer NOT NULL,
        "rythme" character varying(10) NOT NULL,
        "mode_ordre" character varying(10) NOT NULL,
        "date_depart" date NOT NULL,
        "statut" character varying(15) NOT NULL DEFAULT 'en_formation',
        "ordre_propose" jsonb,
        "cree_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "lance_le" TIMESTAMP WITH TIME ZONE,
        "annule_le" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_groupes" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_groupes_code_invitation" UNIQUE ("code_invitation"),
        CONSTRAINT "CHK_groupes_montants" CHECK ("cotisation" > 0 AND "nombre_mains" >= 2 AND "max_mains_par_personne" BETWEEN 1 AND "nombre_mains" - 1),
        CONSTRAINT "CHK_groupes_rythme" CHECK ("rythme" IN ('semaine', 'mois')),
        CONSTRAINT "CHK_groupes_mode_ordre" CHECK ("mode_ordre" IN ('tirage', 'choisi')),
        CONSTRAINT "CHK_groupes_statut" CHECK ("statut" IN ('en_formation', 'lance', 'annule')),
        CONSTRAINT "FK_groupes_createur" FOREIGN KEY ("createur_id") REFERENCES "membres"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_groupes_pays" FOREIGN KEY ("code_pays") REFERENCES "pays"("code") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "adhesions_groupe" (
        "id" SERIAL NOT NULL,
        "groupe_id" integer NOT NULL,
        "membre_id" integer NOT NULL,
        "nombre_mains" integer NOT NULL,
        "version_regles" character varying(20) NOT NULL,
        "rejoint_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "ordre_accepte_le" TIMESTAMP WITH TIME ZONE,
        "quitte_le" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_adhesions_groupe" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_adhesions_groupe_mains" CHECK ("nombre_mains" > 0),
        CONSTRAINT "FK_adhesions_groupe_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_adhesions_groupe_membre" FOREIGN KEY ("membre_id") REFERENCES "membres"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_adhesion_groupe_en_cours" ON "adhesions_groupe" ("groupe_id", "membre_id") WHERE "quitte_le" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_adhesions_groupe_membre" ON "adhesions_groupe" ("membre_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE "mains_groupe" (
        "id" SERIAL NOT NULL,
        "groupe_id" integer NOT NULL,
        "adhesion_id" integer NOT NULL,
        "rang" integer NOT NULL,
        CONSTRAINT "PK_mains_groupe" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_main_groupe_rang" UNIQUE ("groupe_id", "rang"),
        CONSTRAINT "FK_mains_groupe_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_mains_groupe_adhesion" FOREIGN KEY ("adhesion_id") REFERENCES "adhesions_groupe"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "tours_groupe" (
        "id" SERIAL NOT NULL,
        "groupe_id" integer NOT NULL,
        "numero" integer NOT NULL,
        "date_echeance" date NOT NULL,
        "beneficiaire_id" integer NOT NULL,
        CONSTRAINT "PK_tours_groupe" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tour_groupe_numero" UNIQUE ("groupe_id", "numero"),
        CONSTRAINT "UQ_tour_groupe_beneficiaire" UNIQUE ("beneficiaire_id"),
        CONSTRAINT "FK_tours_groupe_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_tours_groupe_beneficiaire" FOREIGN KEY ("beneficiaire_id") REFERENCES "mains_groupe"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "echeances_groupe" (
        "id" SERIAL NOT NULL,
        "tour_id" integer NOT NULL,
        "main_id" integer NOT NULL,
        "montant" integer NOT NULL,
        "statut" character varying(10) NOT NULL DEFAULT 'a_payer',
        CONSTRAINT "PK_echeances_groupe" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_echeance_groupe_tour_main" UNIQUE ("tour_id", "main_id"),
        CONSTRAINT "CHK_echeance_groupe_montant" CHECK ("montant" > 0),
        CONSTRAINT "CHK_echeance_groupe_statut" CHECK ("statut" IN ('a_payer', 'payee')),
        CONSTRAINT "FK_echeances_groupe_tour" FOREIGN KEY ("tour_id") REFERENCES "tours_groupe"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_echeances_groupe_main" FOREIGN KEY ("main_id") REFERENCES "mains_groupe"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
        ('groupe_tailles', '2,5,10,15', 'Tontine de groupe : tailles permises, en mains (séparées par des virgules)'),
        ('groupe_cotisation_minimale', '500', 'Tontine de groupe : cotisation minimale par main et par tour (devise du pays)'),
        ('groupe_cagnotte_maximale', '1000000', 'Tontine de groupe : cagnotte maximale d''un tour (limite d''un versement FedaPay ; devise du pays)'),
        ('groupe_part_mains_par_personne', '50', 'Tontine de groupe : part maximale des mains pour une même personne (%)')
      ON CONFLICT ("cle") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE "cle" IN ('groupe_tailles', 'groupe_cotisation_minimale', 'groupe_cagnotte_maximale', 'groupe_part_mains_par_personne')`,
    );
    for (const table of [
      'echeances_groupe',
      'tours_groupe',
      'mains_groupe',
      'adhesions_groupe',
      'groupes',
    ]) {
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
  }
}
