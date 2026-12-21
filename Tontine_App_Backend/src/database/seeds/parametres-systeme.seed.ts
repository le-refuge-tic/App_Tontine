import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../config/typeorm.config';
import { ParametreSysteme } from '../../parametre-systeme/entities/parametre-systeme.entity';
import { Membre } from '../../membre/entities/membre.entity';
import { Portefeuille } from '../../portefeuille/entities/portefeuille.entity';
import { Role, StatutMembre } from '../../common/enums';
import { normaliserPhone } from '../../common/utils/telephone.util';
import { Pays } from '../../pays/entities/pays.entity';
import { CODE_PAYS_PAR_DEFAUT } from '../../pays/pays.service';

/**
 * Paramètres système (métier + sécurité). Idempotent : seules les clés absentes sont ajoutées.
 */
const parametres: Array<{ cle: string; valeur: string; description: string }> =
  [
    // ---- Métier ----
    {
      cle: 'mise_minimale',
      valeur: '500',
      description:
        "Mise de base minimale d'une souscription (tout entier supérieur ou égal ; devise du pays)",
    },
    {
      cle: 'jours_par_mois',
      valeur: '31',
      description: 'Nombre de jours de paiement par cycle',
    },
    {
      cle: 'penalite_epargne_anticipee',
      valeur: '5',
      description: "Pénalité (%) sur un retrait d'épargne avant échéance",
    },
    {
      cle: 'retenue_epargne_echeance',
      valeur: '2.75',
      description: "Retenue (%) sur un retrait d'épargne à ou après échéance",
    },
    {
      cle: 'epargne_minimale',
      valeur: '1',
      description: "Montant minimal d'un dépôt d'épargne (FCFA)",
    },
    {
      cle: 'mois_regularite_pret',
      valeur: '6',
      description: "Nombre de mois de régularité d'un prêt",
    },
    {
      cle: 'multiplicateur_pret',
      valeur: '4',
      description:
        'Multiplicateur du plafond de prêt (retirable du mois x multiplicateur)',
    },
    // ---- Sécurité anti-bruteforce ----
    {
      cle: 'max_tentatives_connexion',
      valeur: '5',
      description: 'Nombre maximal de tentatives de connexion avant blocage',
    },
    {
      cle: 'duree_blocage_connexion_minutes',
      valeur: '15',
      description:
        'Durée du blocage de connexion (minutes) après trop de tentatives',
    },
    {
      cle: 'max_tentatives_code_retrait',
      valeur: '3',
      description:
        'Nombre maximal de tentatives de code de retrait avant blocage',
    },
    {
      cle: 'duree_blocage_code_retrait_minutes',
      valeur: '30',
      description:
        'Durée du blocage du code de retrait (minutes) après trop de tentatives',
    },
    // ---- Retrait de cotisation ----
    {
      cle: 'penalite_retrait_cotisation',
      valeur: '0',
      description:
        'Pénalité (%) sur un retrait anticipé (cycle en cours non bouclé). 0 = aucune pénalité',
    },
    {
      cle: 'retenue_retrait_cotisation',
      valeur: '0',
      description:
        "Retenue (%) sur l'argent d'un cycle bouclé. 0 = aucune retenue (décision M. Roland)",
    },
    // ---- Fin de cycle ----
    {
      cle: 'rappel_fin_cycle_1',
      valeur: '5',
      description:
        'Premier rappel « nouveau cycle ? » : nombre de jours avant la fin du cycle',
    },
    {
      cle: 'rappel_fin_cycle_2',
      valeur: '2',
      description:
        'Second rappel « nouveau cycle ? » : nombre de jours avant la fin du cycle',
    },
    // ---- Score de fiabilité ----
    {
      cle: 'score_periode_mois',
      valeur: '6',
      description: 'Score de fiabilité : période prise en compte (mois)',
    },
    {
      cle: 'score_poids_regularite',
      valeur: '50',
      description: 'Score : poids de la régularité (jours payés / jours dus)',
    },
    {
      cle: 'score_poids_cycles_boucles',
      valeur: '20',
      description: 'Score : poids des cycles bouclés (31 jours payés)',
    },
    {
      cle: 'score_poids_retraits',
      valeur: '15',
      description: 'Score : poids de la discipline de retrait',
    },
    {
      cle: 'score_poids_anciennete',
      valeur: '10',
      description: "Score : poids de l'ancienneté (1 point par mois)",
    },
    {
      cle: 'score_poids_projets',
      valeur: '5',
      description: 'Score : poids des projets (objectif atteint)',
    },
    {
      cle: 'score_points_par_retrait_penalise',
      valeur: '5',
      description: 'Score : points perdus par retrait pénalisé',
    },
    {
      cle: 'score_seuil_correct',
      valeur: '40',
      description: 'Score : niveau « Correct » à partir de',
    },
    {
      cle: 'score_seuil_fiable',
      valeur: '70',
      description: 'Score : niveau « Fiable » à partir de',
    },
    {
      cle: 'score_seuil_tres_fiable',
      valeur: '85',
      description: 'Score : niveau « Très fiable » à partir de',
    },
    // ---- FedaPay ----
    {
      cle: 'pourcentage_frais_fedapay',
      valeur: '0',
      description:
        'Pourcentage des frais FedaPay ajoutés au montant du dépôt (0 = aucun frais)',
    },
  ];

async function run(): Promise<void> {
  const dataSource = new DataSource(
    buildDataSourceOptions({
      host: process.env.DB_HOST ?? '',
      port: Number(process.env.DB_PORT ?? 5432),
      user: process.env.DB_USER ?? '',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_NAME ?? '',
    }),
  );

  await dataSource.initialize();

  try {
    // ---- 1. Paramètres système ----
    const paramRepo = dataSource.getRepository(ParametreSysteme);
    // Seulement les paramètres absents : une valeur changée par l'admin est gardée.
    const avant = await paramRepo.count();
    await paramRepo
      .createQueryBuilder()
      .insert()
      .values(parametres)
      .orIgnore()
      .execute();
    const ajoutes = (await paramRepo.count()) - avant;
    console.log(
      `Seed : ${ajoutes} paramètre(s) système ajouté(s), ${parametres.length - ajoutes} déjà présent(s) et inchangé(s).`,
    );

    // ---- 2. Premier administrateur ----
    const adminPhone = process.env.ADMIN_PHONE;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPhone || !adminPassword) {
      console.log(
        'Seed : ADMIN_PHONE ou ADMIN_PASSWORD absent — création du compte admin ignorée.',
      );
    } else {
      const membreRepo = dataSource.getRepository(Membre);

      // Même normalisation que la connexion (indicatif ajouté), sinon l'admin
      // créé ici ne pourrait jamais se connecter. L'admin est rattaché au pays
      // par défaut (Bénin).
      const pays = await dataSource
        .getRepository(Pays)
        .findOneByOrFail({ code: CODE_PAYS_PAR_DEFAUT });
      const phoneNormalise = normaliserPhone(adminPhone, pays);

      const adminExistant = await membreRepo.findOneBy({
        phone: phoneNormalise,
      });
      if (adminExistant) {
        console.log('Seed : compte admin déjà existant — ignoré.');
      } else {
        const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);
        const hashedPassword = await bcrypt.hash(adminPassword, rounds);

        await dataSource.transaction(async (manager) => {
          const mRepo = manager.getRepository(Membre);
          const pRepo = manager.getRepository(Portefeuille);

          const admin = mRepo.create({
            nom: 'Administrateur',
            phone: phoneNormalise,
            codePays: pays.code,
            password: hashedPassword,
            role: Role.ADMIN,
            statut: StatutMembre.ACTIF,
          });
          const savedAdmin = await mRepo.save(admin);

          const portefeuille = pRepo.create({
            soldeCotisation: 0,
            soldeEpargne: 0,
            soldeBloque: 0,
            membre: savedAdmin,
          });
          await pRepo.save(portefeuille);
        });

        console.log('Seed : compte admin créé.');
      }
    }
  } finally {
    await dataSource.destroy();
  }
}

run().catch((err: unknown) => {
  console.error('Erreur lors du seed :', err);
  process.exit(1);
});
