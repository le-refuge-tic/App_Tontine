import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Score de fiabilité (14/12/2026) :
 * 1. Table `scores_fiabilite` : historique quotidien (vu par l'admin).
 * 2. Paramètres du score (poids, période, seuils), modifiables par l'admin.
 */
export class ScoreFiabilite1796500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "scores_fiabilite" (
        "id" SERIAL NOT NULL,
        "membre_id" integer NOT NULL,
        "date" date NOT NULL,
        "score" integer,
        "niveau" character varying(20) NOT NULL,
        "criteres" jsonb NOT NULL,
        "calcule_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_scores_fiabilite" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_score_membre_date" UNIQUE ("membre_id", "date"),
        CONSTRAINT "FK_scores_fiabilite_membre" FOREIGN KEY ("membre_id") REFERENCES "membres"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
        ('score_periode_mois', '6', 'Score de fiabilité : période prise en compte (mois)'),
        ('score_poids_regularite', '50', 'Score : poids de la régularité (jours payés / jours dus)'),
        ('score_poids_cycles_boucles', '20', 'Score : poids des cycles bouclés (31 jours payés)'),
        ('score_poids_retraits', '15', 'Score : poids de la discipline de retrait'),
        ('score_poids_anciennete', '10', 'Score : poids de l''ancienneté (1 point par mois)'),
        ('score_poids_projets', '5', 'Score : poids des projets (objectif atteint)'),
        ('score_points_par_retrait_penalise', '5', 'Score : points perdus par retrait pénalisé'),
        ('score_seuil_correct', '40', 'Score : niveau « Correct » à partir de'),
        ('score_seuil_fiable', '70', 'Score : niveau « Fiable » à partir de'),
        ('score_seuil_tres_fiable', '85', 'Score : niveau « Très fiable » à partir de')
      ON CONFLICT ("cle") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE starts_with("cle", 'score_')`,
    );
    await queryRunner.query(`DROP TABLE "scores_fiabilite"`);
  }
}
