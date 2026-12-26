import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Tontine de groupe, lot 2 (décisions du 24-25/12/2026) : l'argent.
 * 1. `echeances_groupe` : montant payé (une dette peut être déduite en
 *    partie), créateur qui a payé pour un autre, et statut `compensee` (part du bénéficiaire dans son propre tour).
 * 2. `tours_groupe` : statut, clôture, commission prise, rappel envoyé.
 * 3. `groupes` : taux de commission (0 pour les groupes existants, dont les
 *    règles acceptées n'en parlent pas) et statut `termine`.
 * 4. `transactions` et `ecritures_comptables` : groupe concerné.
 * 5. `portefeuilles.solde_groupe`.
 * 6. Paramètre `groupe_commission` (2,75 %).
 *
 * Note : `ALTER TYPE ... ADD VALUE` est irréversible dans PostgreSQL ; le
 * `down` laisse ces valeurs, sans effet. Il échoue si de l'argent de groupe a
 * déjà circulé : le grand livre ne s'efface pas.
 */
export class ArgentTontineGroupe1797300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const type of [
      'cotisation_groupe',
      'cagnotte_groupe',
      'trop_percu_groupe',
      'commission_groupe',
      'dette_groupe',
      'retrait_groupe',
    ]) {
      await queryRunner.query(
        `ALTER TYPE "public"."ecritures_comptables_type_enum" ADD VALUE IF NOT EXISTS '${type}'`,
      );
    }
    await queryRunner.query(
      `ALTER TYPE "public"."caisse_application_source_enum" ADD VALUE IF NOT EXISTS 'commission_groupe'`,
    );

    await queryRunner.query(`
      ALTER TABLE "echeances_groupe"
        ADD "montant_paye" integer NOT NULL DEFAULT 0,
        ADD "paye_par_id" integer,
        ADD CONSTRAINT "FK_echeances_groupe_paye_par" FOREIGN KEY ("paye_par_id") REFERENCES "membres"("id") ON DELETE RESTRICT,
        ADD CONSTRAINT "CHK_echeance_groupe_paye" CHECK ("montant_paye" BETWEEN 0 AND "montant"),
        DROP CONSTRAINT "CHK_echeance_groupe_statut",
        ADD CONSTRAINT "CHK_echeance_groupe_statut" CHECK ("statut" IN ('a_payer', 'payee', 'compensee'))
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_echeances_groupe_main" ON "echeances_groupe" ("main_id")`,
    );
    await queryRunner.query(`
      ALTER TABLE "tours_groupe"
        ADD "statut" character varying(10) NOT NULL DEFAULT 'ouvert',
        ADD "cloture_le" TIMESTAMP WITH TIME ZONE,
        ADD "commission" integer NOT NULL DEFAULT 0,
        ADD "rappel_envoye_le" TIMESTAMP WITH TIME ZONE,
        ADD CONSTRAINT "CHK_tour_groupe_statut" CHECK ("statut" IN ('ouvert', 'cloture')),
        ADD CONSTRAINT "CHK_tour_groupe_commission" CHECK ("commission" >= 0)
    `);
    await queryRunner.query(`
      ALTER TABLE "groupes"
        ADD "taux_commission" numeric(5,2) NOT NULL DEFAULT 0,
        ADD "termine_le" TIMESTAMP WITH TIME ZONE,
        ADD CONSTRAINT "CHK_groupes_taux_commission" CHECK ("taux_commission" BETWEEN 0 AND 100),
        DROP CONSTRAINT "CHK_groupes_statut",
        ADD CONSTRAINT "CHK_groupes_statut" CHECK ("statut" IN ('en_formation', 'lance', 'annule', 'termine'))
    `);

    await queryRunner.query(`
      ALTER TABLE "transactions"
        ADD "groupe_id" integer,
        ADD "echeances_cibles" jsonb,
        ADD CONSTRAINT "FK_transactions_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT,
        ADD CONSTRAINT "CHK_transactions_un_seul_objet" CHECK (NOT ("groupe_id" IS NOT NULL AND ("epargne_id" IS NOT NULL OR "cycle_id" IS NOT NULL)))
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_transaction_groupe" ON "transactions" ("groupe_id") WHERE "groupe_id" IS NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "ecritures_comptables"
        ADD "groupe_id" integer,
        ADD CONSTRAINT "FK_ecritures_comptables_groupe" FOREIGN KEY ("groupe_id") REFERENCES "groupes"("id") ON DELETE RESTRICT
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_ecriture_groupe" ON "ecritures_comptables" ("groupe_id", "membre_id") WHERE "groupe_id" IS NOT NULL`,
    );
    await queryRunner.query(`
      ALTER TABLE "portefeuilles"
        ADD "solde_groupe" integer NOT NULL DEFAULT 0,
        ADD CONSTRAINT "CHK_portefeuilles_solde_groupe" CHECK ("solde_groupe" >= 0)
    `);

    await queryRunner.query(`
      INSERT INTO "parametres_systeme" ("cle", "valeur", "description") VALUES
        ('groupe_commission', '2.75', 'Tontine de groupe : commission sur la cagnotte complète, prise une fois par tour (%)')
      ON CONFLICT ("cle") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [{ nombre }] = (await queryRunner.query(
      `SELECT COUNT(*)::int AS nombre FROM "transactions" WHERE "groupe_id" IS NOT NULL`,
    )) as { nombre: number }[];
    if (nombre > 0) {
      throw new Error(
        'Retour en arrière impossible : des transactions de groupe existent.',
      );
    }
    await queryRunner.query(
      `DELETE FROM "parametres_systeme" WHERE "cle" = 'groupe_commission'`,
    );
    await queryRunner.query(
      `ALTER TABLE "portefeuilles" DROP COLUMN "solde_groupe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ecritures_comptables" DROP COLUMN "groupe_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "CHK_transactions_un_seul_objet", DROP COLUMN "echeances_cibles", DROP COLUMN "groupe_id"`,
    );
    await queryRunner.query(
      `UPDATE "groupes" SET "statut" = 'lance' WHERE "statut" = 'termine'`,
    );
    await queryRunner.query(`
      ALTER TABLE "groupes"
        DROP CONSTRAINT "CHK_groupes_statut",
        ADD CONSTRAINT "CHK_groupes_statut" CHECK ("statut" IN ('en_formation', 'lance', 'annule')),
        DROP COLUMN "termine_le",
        DROP COLUMN "taux_commission"
    `);
    await queryRunner.query(`
      ALTER TABLE "tours_groupe"
        DROP COLUMN "rappel_envoye_le",
        DROP COLUMN "commission",
        DROP COLUMN "cloture_le",
        DROP COLUMN "statut"
    `);
    await queryRunner.query(`DROP INDEX "public"."IDX_echeances_groupe_main"`);
    await queryRunner.query(
      `UPDATE "echeances_groupe" SET "statut" = 'a_payer' WHERE "statut" = 'compensee'`,
    );
    await queryRunner.query(`
      ALTER TABLE "echeances_groupe"
        DROP CONSTRAINT "CHK_echeance_groupe_statut",
        ADD CONSTRAINT "CHK_echeance_groupe_statut" CHECK ("statut" IN ('a_payer', 'payee')),
        DROP COLUMN "paye_par_id",
        DROP COLUMN "montant_paye"
    `);
  }
}
