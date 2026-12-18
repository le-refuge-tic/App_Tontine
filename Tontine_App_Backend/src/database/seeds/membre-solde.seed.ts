import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource, EntityManager } from 'typeorm';
import { buildDataSourceOptions } from '../../config/typeorm.config';
import { Membre } from '../../membre/entities/membre.entity';
import { Portefeuille } from '../../portefeuille/entities/portefeuille.entity';
import { Souscription } from '../../souscription/entities/souscription.entity';
import { Cycle } from '../../cycle/entities/cycle.entity';
import { EcritureComptable } from '../../ecriture-comptable/entities/ecriture-comptable.entity';
import { CaisseApplication } from '../../caisse-application/entities/caisse-application.entity';
import {
  Regularite,
  Role,
  SensEcriture,
  SourceCaisse,
  StatutCycle,
  StatutJourCotisation,
  StatutMembre,
  StatutSouscription,
  TypeEcriture,
} from '../../common/enums';
import { construireCycle } from '../../common/utils/cycle.util';
import {
  ajouterJours,
  aujourdhuiLocal,
  calculerDateFinCycle,
  dateLocaleISO,
  dernierJourMoisISO,
  premierJourMoisISO,
} from '../../common/utils/dates.util';
import { normaliserPhone } from '../../common/utils/telephone.util';
import { Pays } from '../../pays/entities/pays.entity';
import { CODE_PAYS_PAR_DEFAUT } from '../../pays/pays.service';

/**
 * Seed de développement : un membre qui a déjà un SOLDE de cotisation, pour
 * tester l'aperçu de retrait (option A) sans FedaPay.
 *
 * - Cycle 1 = mois précédent : terminé, tous les jours payés. Écritures datées
 *   de ce mois-là → argent « libre » (retiré sans pénalité).
 * - Cycle 2 = mois courant : en cours, jours payés jusqu'à aujourd'hui inclus.
 *   Écritures datées d'aujourd'hui → argent pénalisé avant la fin du cycle.
 *
 * Toutes les écritures passent par EcritureComptable.enregistrer.
 * Téléphone et mot de passe lus dans le .env (SEED_MEMBRE_PHONE,
 * SEED_MEMBRE_PASSWORD), jamais affichés. Ne modifie rien si le membre existe
 * déjà. Refuse de s'exécuter en production.
 *
 *   npm run seed:membre-solde
 *
 * Avec `--jours-manques` : un seul cycle, commencé il y a 14 jours, dont
 * certains jours passés n'ont pas été payés (carnet : jours « manqués »).
 *
 *   npm run seed:membre-solde -- --jours-manques
 */
const MISE = 1000;
const NOM = 'Membre Test Retrait';
const AVEC_JOURS_MANQUES = process.argv.includes('--jours-manques');
/** Ancienneté du cycle et rangs des jours non payés, avec `--jours-manques`. */
const JOURS_DEPUIS_DEPART = 14;
const RANGS_MANQUES: readonly number[] = [3, 7, 8, 12];

/** Résultat de la création d'un cycle payé. */
interface CycleCotise {
  cycle: Cycle;
  cotise: number;
  fonds: number;
}

/**
 * Crée un cycle, marque payés ses jours jusqu'à `payeJusquAu` inclus et
 * enregistre les écritures correspondantes (cotisation + fonds de caisse).
 * `dateEcriture` absente = écritures datées de maintenant.
 */
async function creerCycleCotise(
  manager: EntityManager,
  souscription: Souscription,
  numero: number,
  bornes: { debut: string; fin: string; payeJusquAu: string },
  statut: StatutCycle,
  fuseau: string,
  dateEcriture?: Date,
  rangsManques: readonly number[] = [],
): Promise<CycleCotise> {
  const cycle = construireCycle({
    souscription,
    numero,
    dateDebut: bornes.debut,
    dateFin: bornes.fin,
    miseBase: MISE,
    regularite: Regularite.JOUR,
  });
  cycle.statut = statut;
  let cotise = 0;
  for (const jour of cycle.jourCotisations) {
    if (
      jour.datePrevue <= bornes.payeJusquAu &&
      !rangsManques.includes(jour.numeroJour)
    ) {
      jour.montantPaye = jour.montantDu;
      jour.statut = StatutJourCotisation.PAYE;
      cotise += jour.montantDu;
    }
  }
  const cycleSauve = await manager.getRepository(Cycle).save(cycle);

  const commun = {
    membre: { id: souscription.membre.id },
    cycle: { id: cycleSauve.id },
    date: dateEcriture,
  };
  await EcritureComptable.enregistrer(manager, {
    ...commun,
    type: TypeEcriture.COTISATION,
    montant: cotise,
    sens: SensEcriture.CREDIT,
    description: `Cotisation cycle ${cycleSauve.id} (seed)`,
  });
  const ecritureFonds = await EcritureComptable.enregistrer(manager, {
    ...commun,
    type: TypeEcriture.FONDS_CAISSE,
    montant: cycleSauve.fondsCaisseRetenu,
    sens: SensEcriture.DEBIT,
    description: `Fonds de caisse cycle ${cycleSauve.id} (seed)`,
  });
  const caisseRepo = manager.getRepository(CaisseApplication);
  await caisseRepo.save(
    caisseRepo.create({
      source: SourceCaisse.FONDS_CAISSE,
      montant: cycleSauve.fondsCaisseRetenu,
      date: dateLocaleISO(fuseau, dateEcriture),
      ecritureComptable: ecritureFonds,
    }),
  );
  return { cycle: cycleSauve, cotise, fonds: cycleSauve.fondsCaisseRetenu };
}

/** Crée le membre et sa souscription active. */
async function creerMembreEtSouscription(
  manager: EntityManager,
  phone: string,
  motDePasse: string,
  dateDemarrage: string,
  codePays: string,
): Promise<Souscription> {
  const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);
  const membre = await manager.getRepository(Membre).save(
    manager.getRepository(Membre).create({
      nom: NOM,
      phone,
      codePays,
      password: await bcrypt.hash(motDePasse, rounds),
      role: Role.MEMBRE,
      statut: StatutMembre.ACTIF,
    }),
  );
  const souscriptionRepo = manager.getRepository(Souscription);
  const souscription = await souscriptionRepo.save(
    souscriptionRepo.create({
      miseBase: MISE,
      regularite: Regularite.JOUR,
      dateDemarrage,
      statut: StatutSouscription.ACTIVE,
      prochaineMiseBase: null,
      prochaineRegularite: null,
      membre,
    }),
  );
  souscription.membre = membre;
  return souscription;
}

/** `--jours-manques` : un cycle en cours avec des jours passés non payés. */
async function remplirAvecJoursManques(
  manager: EntityManager,
  phone: string,
  motDePasse: string,
  pays: Pays,
): Promise<void> {
  const aujourdhui = dateLocaleISO(pays.fuseau);
  const debut = ajouterJours(aujourdhui, -JOURS_DEPUIS_DEPART);
  const souscription = await creerMembreEtSouscription(
    manager,
    phone,
    motDePasse,
    debut,
    pays.code,
  );
  const { cycle, cotise, fonds } = await creerCycleCotise(
    manager,
    souscription,
    1,
    {
      debut,
      fin: calculerDateFinCycle(debut),
      // Le jour même reste à payer.
      payeJusquAu: ajouterJours(aujourdhui, -1),
    },
    StatutCycle.EN_COURS,
    pays.fuseau,
    undefined,
    RANGS_MANQUES,
  );
  const portefeuilleRepo = manager.getRepository(Portefeuille);
  await portefeuilleRepo.save(
    portefeuilleRepo.create({
      // Le fonds de caisse appartient à l'application (décision du 18/12/2026).
      soldeCotisation: cotise - fonds,
      soldeEpargne: 0,
      soldeBloque: 0,
      membre: { id: souscription.membre.id },
    }),
  );
  console.log(
    `Seed membre-solde : membre « ${NOM} » créé, avec des jours manqués.\n` +
      `  Cycle en cours (${cycle.dateDebut} → ${cycle.dateFin}) : ${cotise} cotisés, ${fonds} de fonds de caisse.\n` +
      `  Jours manqués : ${RANGS_MANQUES.map((r) => ajouterJours(debut, r - 1)).join(', ')}.`,
  );
}

async function remplir(
  manager: EntityManager,
  phone: string,
  motDePasse: string,
  pays: Pays,
): Promise<void> {
  const aujourdhui = aujourdhuiLocal(pays.fuseau);
  const moisCourantDebut = premierJourMoisISO(
    aujourdhui.annee,
    aujourdhui.mois,
  );
  // Mois précédent (mois 0-indexé : janvier → décembre de l'année d'avant).
  const precedent =
    aujourdhui.mois === 0
      ? { annee: aujourdhui.annee - 1, mois: 11 }
      : { annee: aujourdhui.annee, mois: aujourdhui.mois - 1 };
  const precedentDebut = premierJourMoisISO(precedent.annee, precedent.mois);
  const precedentFin = dernierJourMoisISO(precedent.annee, precedent.mois);

  const souscription = await creerMembreEtSouscription(
    manager,
    phone,
    motDePasse,
    precedentDebut,
    pays.code,
  );
  // Midi au Bénin (11 h UTC) le dernier jour du mois précédent.
  const dateCycleTermine = new Date(`${precedentFin}T11:00:00Z`);
  const termine = await creerCycleCotise(
    manager,
    souscription,
    1,
    { debut: precedentDebut, fin: precedentFin, payeJusquAu: precedentFin },
    StatutCycle.TERMINE,
    pays.fuseau,
    dateCycleTermine,
  );
  const enCours = await creerCycleCotise(
    manager,
    souscription,
    2,
    {
      debut: moisCourantDebut,
      fin: dernierJourMoisISO(aujourdhui.annee, aujourdhui.mois),
      payeJusquAu: dateLocaleISO(pays.fuseau),
    },
    StatutCycle.EN_COURS,
    pays.fuseau,
  );

  // Le fonds de caisse appartient à l'application (décision du 18/12/2026).
  const soldeCotisation =
    termine.cotise - termine.fonds + enCours.cotise - enCours.fonds;
  const portefeuilleRepo = manager.getRepository(Portefeuille);
  await portefeuilleRepo.save(
    portefeuilleRepo.create({
      soldeCotisation,
      soldeEpargne: 0,
      soldeBloque: 0,
      membre: { id: souscription.membre.id },
    }),
  );

  const libre = termine.cotise - termine.fonds;
  const cycleEnCours = enCours.cotise - enCours.fonds;
  console.log(
    `Seed membre-solde : membre « ${NOM} » créé.\n` +
      `  Cycle terminé (${precedentDebut} → ${precedentFin}) : ${termine.cotise} cotisés, ${termine.fonds} de fonds de caisse.\n` +
      `  Cycle en cours (${enCours.cycle.dateDebut} → ${enCours.cycle.dateFin}) : ${enCours.cotise} cotisés, ${enCours.fonds} de fonds de caisse.\n` +
      `  Retirable attendu : ${libre + cycleEnCours} (dont ${libre} sans pénalité, ${cycleEnCours} pénalisés avant la fin du cycle).`,
  );
}

async function run(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    console.error('Seed membre-solde refusé en production.');
    process.exit(1);
  }
  const phoneBrut = process.env.SEED_MEMBRE_PHONE;
  const motDePasse = process.env.SEED_MEMBRE_PASSWORD;
  if (!phoneBrut || !motDePasse) {
    console.error(
      'Seed membre-solde : ajoutez SEED_MEMBRE_PHONE et SEED_MEMBRE_PASSWORD dans le .env.',
    );
    process.exit(1);
  }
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
    // Le membre de test est créé dans le pays par défaut (Bénin).
    const pays = await dataSource
      .getRepository(Pays)
      .findOneByOrFail({ code: CODE_PAYS_PAR_DEFAUT });
    const phone = normaliserPhone(phoneBrut, pays);
    const existant = await dataSource
      .getRepository(Membre)
      .findOneBy({ phone });
    if (existant) {
      console.log(
        'Seed membre-solde : ce membre existe déjà — rien n’est modifié.',
      );
      return;
    }
    await dataSource.transaction((manager) =>
      AVEC_JOURS_MANQUES
        ? remplirAvecJoursManques(manager, phone, motDePasse, pays)
        : remplir(manager, phone, motDePasse, pays),
    );
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((err: unknown) => {
  console.error('Erreur lors du seed membre-solde :', err);
  process.exit(1);
});
