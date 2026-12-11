import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Plusieurs pays (décision du 11/12/2026).
 *
 * - Tables `pays` et `moyens_paiement`.
 * - 5 pays couverts par FedaPay (doc lue le 11/12/2026). Actifs : Bénin, Côte
 *   d'Ivoire, Togo (encaissement ET retrait). Sénégal et Niger : inactifs, car
 *   FedaPay n'y annonce pas de retrait (payout).
 * - Chaque membre est rattaché à un pays ; les membres existants → Bénin.
 * - Une transaction garde le moyen de paiement choisi (retrait).
 *
 * Pour ajouter un pays plus tard : une nouvelle migration qui insère une ligne
 * dans `pays` et ses lignes dans `moyens_paiement`. Aucun code à modifier.
 */
export class PlusieursPays1796200000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "pays" (
        "code" character varying(2) NOT NULL,
        "nom" character varying(100) NOT NULL,
        "indicatif" character varying(4) NOT NULL,
        "longueur_numero" integer NOT NULL,
        "fuseau" character varying(50) NOT NULL,
        "code_devise" character varying(3) NOT NULL,
        "symbole_devise" character varying(10) NOT NULL,
        "actif" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_pays" PRIMARY KEY ("code"),
        CONSTRAINT "CHK_pays_longueur_numero" CHECK ("longueur_numero" BETWEEN 6 AND 12)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "moyens_paiement" (
        "id" SERIAL NOT NULL,
        "code_pays" character varying(2) NOT NULL,
        "fournisseur" character varying(30) NOT NULL,
        "code" character varying(50) NOT NULL,
        "libelle" character varying(100) NOT NULL,
        "collecte" boolean NOT NULL DEFAULT true,
        "retrait" boolean NOT NULL DEFAULT false,
        "actif" boolean NOT NULL DEFAULT true,
        "ordre" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_moyens_paiement" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_moyen_paiement_pays_fournisseur_code" UNIQUE ("code_pays", "fournisseur", "code"),
        CONSTRAINT "FK_moyens_paiement_pays" FOREIGN KEY ("code_pays") REFERENCES "pays"("code")
      )
    `);

    await queryRunner.query(`
      INSERT INTO "pays" ("code", "nom", "indicatif", "longueur_numero", "fuseau", "code_devise", "symbole_devise", "actif") VALUES
        ('BJ', 'Bénin',         '229', 10, 'Africa/Porto-Novo', 'XOF', 'FCFA', true),
        ('CI', 'Côte d''Ivoire', '225', 10, 'Africa/Abidjan',    'XOF', 'FCFA', true),
        ('TG', 'Togo',          '228',  8, 'Africa/Lome',       'XOF', 'FCFA', true),
        ('SN', 'Sénégal',       '221',  9, 'Africa/Dakar',      'XOF', 'FCFA', false),
        ('NE', 'Niger',         '227',  8, 'Africa/Niamey',     'XOF', 'FCFA', false)
    `);
    // Codes FedaPay (« mode ») : docs.fedapay.com/fr/payment-methods.md.
    // TODO(verifier) : confirmer chaque code en sandbox (la doc écrit aussi « mtn »).
    await queryRunner.query(`
      INSERT INTO "moyens_paiement" ("code_pays", "fournisseur", "code", "libelle", "collecte", "retrait", "ordre") VALUES
        ('BJ', 'fedapay', 'mtn_open',  'MTN Mobile Money', true, true,  1),
        ('BJ', 'fedapay', 'moov',      'Moov Money',       true, true,  2),
        ('BJ', 'fedapay', 'sbin',      'Celtiis Cash',     true, true,  3),
        ('CI', 'fedapay', 'mtn_ci',    'MTN Mobile Money', true, true,  1),
        ('TG', 'fedapay', 'togocel',   'Mixx By Yas',      true, true,  1),
        ('TG', 'fedapay', 'moov_tg',   'Moov Money',       true, false, 2),
        ('SN', 'fedapay', 'free_sn',   'Free Money',       true, false, 1),
        ('NE', 'fedapay', 'airtel_ne', 'Airtel Money',     true, false, 1)
    `);

    // Membres : rattachement au pays (existants → Bénin).
    await queryRunner.query(
      `ALTER TABLE "membres" ADD COLUMN "code_pays" character varying(2)`,
    );
    await queryRunner.query(`UPDATE "membres" SET "code_pays" = 'BJ'`);
    await queryRunner.query(
      `ALTER TABLE "membres" ALTER COLUMN "code_pays" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "membres" ADD CONSTRAINT "FK_membres_pays" FOREIGN KEY ("code_pays") REFERENCES "pays"("code")`,
    );

    // Transactions : moyen de paiement choisi (facultatif).
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD COLUMN "moyen_paiement_id" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" ADD CONSTRAINT "FK_transactions_moyen_paiement" FOREIGN KEY ("moyen_paiement_id") REFERENCES "moyens_paiement"("id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP CONSTRAINT "FK_transactions_moyen_paiement"`,
    );
    await queryRunner.query(
      `ALTER TABLE "transactions" DROP COLUMN "moyen_paiement_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "membres" DROP CONSTRAINT "FK_membres_pays"`,
    );
    await queryRunner.query(`ALTER TABLE "membres" DROP COLUMN "code_pays"`);
    await queryRunner.query(`DROP TABLE "moyens_paiement"`);
    await queryRunner.query(`DROP TABLE "pays"`);
  }
}
