/**
 * Argent des tontines de groupe (lot 2) sur une VRAIE base PostgreSQL jetable :
 * versements, clôtures, retards, retraits, demandes simultanées. Même base et
 * même commande que `depots.integrite-spec.ts`.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { AdminService } from '../src/admin/admin.service';
import { RevenusService } from '../src/admin/revenus.service';
import { CaisseApplication } from '../src/caisse-application/entities/caisse-application.entity';
import { StatutMembre, StatutTransaction } from '../src/common/enums';
import { ajouterJours, dateLocaleISO } from '../src/common/utils/dates.util';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import { EcritureComptable } from '../src/ecriture-comptable/entities/ecriture-comptable.entity';
import { FedapayClientFaux } from '../src/fedapay/fedapay-client.faux';
import {
  Groupe,
  ModeOrdreGroupe,
  RythmeGroupe,
  StatutGroupe,
} from '../src/groupe/entities/groupe.entity';
import { GroupeAdminService } from '../src/groupe/groupe-admin.service';
import { GroupeService } from '../src/groupe/groupe.service';
import { REGLES_GROUPE } from '../src/groupe/regles-groupe';
import { RetraitGroupeService } from '../src/groupe/retrait-groupe.service';
import { TachesGroupeService } from '../src/groupe/taches-groupe.service';
import { VersementGroupeService } from '../src/groupe/versement-groupe.service';
import { JetonRafraichissementService } from '../src/jeton-rafraichissement/jeton-rafraichissement.service';
import { JetonRetraitConsomme } from '../src/jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import { PlafondRetraitKycService } from '../src/kyc/plafond-retrait-kyc.service';
import { Membre } from '../src/membre/entities/membre.entity';
import { NotificationService } from '../src/notification/notification.service';
import { Notification } from '../src/notification/entities/notification.entity';
import { ParametreSysteme } from '../src/parametre-systeme/entities/parametre-systeme.entity';
import { ParametreSystemeService } from '../src/parametre-systeme/parametre-systeme.service';
import { MoyenPaiement } from '../src/pays/entities/moyen-paiement.entity';
import { Pays } from '../src/pays/entities/pays.entity';
import { PaysService } from '../src/pays/pays.service';
import { Portefeuille } from '../src/portefeuille/entities/portefeuille.entity';
import { PortefeuilleService } from '../src/portefeuille/portefeuille.service';
import { RetraitService } from '../src/retrait/retrait.service';
import { Transaction } from '../src/transaction/entities/transaction.entity';
import { TransactionService } from '../src/transaction/transaction.service';

describe('Argent des groupes (PostgreSQL)', () => {
  let ds: DataSource;
  let groupes: GroupeService;
  let versements: VersementGroupeService;
  let retraits: RetraitGroupeService;
  let taches: TachesGroupeService;
  let transactions: TransactionService;
  let portefeuilles: PortefeuilleService;
  let admin: AdminService;
  let groupesAdmin: GroupeAdminService;
  let revenus: RevenusService;
  let compteur = 0;
  const jwt = new JwtService({ secret: 'test' });
  const aujourdhui = dateLocaleISO('Africa/Porto-Novo');

  beforeAll(async () => {
    ds = new DataSource({
      ...buildDataSourceOptions({
        host: '127.0.0.1',
        port: 55432,
        user: 'postgres',
        password: 'test',
        database: 'tontine_test',
      }),
      migrations: [__dirname + '/../src/database/migrations/*.ts'],
    });
    await ds.initialize();
    await ds.runMigrations();
    // Le seed n'est pas lancé ici : frais absents de la base jetable.
    await ds.query(
      `INSERT INTO parametres_systeme (cle, valeur) VALUES
         ('pourcentage_frais_fedapay', '0'), ('pourcentage_frais_retrait', '0')
       ON CONFLICT (cle) DO NOTHING`,
    );
    const fedapay = new FedapayClientFaux();
    // Chaque paiement a son identifiant (unique en base).
    fedapay.creerTransaction = () =>
      Promise.resolve({
        idFedapay: `T${Date.now()}${++compteur}`,
        statut: 'pending',
      });
    fedapay.creerEtEnvoyerPayout = () =>
      Promise.resolve({
        idFedapayPayout: `P${Date.now()}${++compteur}`,
        statut: 'pending',
      });
    const parametres = new ParametreSystemeService(
      ds.getRepository(ParametreSysteme),
    );
    const pays = new PaysService(
      ds.getRepository(Pays),
      ds.getRepository(MoyenPaiement),
      ds.getRepository(Membre),
    );
    const plafond = new PlafondRetraitKycService(parametres);
    const txRepo = ds.getRepository(Transaction);
    const config = { get: () => undefined } as unknown as ConfigService;
    groupes = new GroupeService(ds.getRepository(Groupe), parametres, pays);
    groupesAdmin = new GroupeAdminService(ds.getRepository(Groupe), groupes);
    versements = new VersementGroupeService(
      txRepo,
      ds.getRepository(Membre),
      parametres,
      fedapay,
      config,
      pays,
    );
    retraits = new RetraitGroupeService(
      txRepo,
      ds.getRepository(Membre),
      fedapay,
      parametres,
      pays,
      plafond,
      new RetraitService(
        txRepo,
        ds.getRepository(Membre),
        ds.getRepository(Portefeuille),
        ds.getRepository(EcritureComptable),
        ds.getRepository(JetonRetraitConsomme),
        fedapay,
        parametres,
        jwt,
        pays,
        plafond,
      ),
    );
    taches = new TachesGroupeService(ds.getRepository(Groupe));
    transactions = new TransactionService(
      txRepo,
      fedapay,
      new NotificationService(ds.getRepository(Notification)),
      pays,
    );
    jest.spyOn(transactions['logger'], 'warn').mockImplementation();
    portefeuilles = new PortefeuilleService(
      ds.getRepository(Portefeuille),
      txRepo,
    );
    admin = new AdminService(
      ds.getRepository(Membre),
      txRepo,
      {
        revoquerTousPourMembre: () => Promise.resolve(),
      } as unknown as JetonRafraichissementService,
      config,
    );
    revenus = new RevenusService(ds.getRepository(CaisseApplication));
  });

  afterAll(() => ds.destroy());

  async function creerMembre(nom: string): Promise<number> {
    const [{ id }] = await ds.query<{ id: number }[]>(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ($1, $2, 'x', 'BJ') RETURNING id`,
      [nom, `arg${Date.now()}${++compteur}`],
    );
    await ds.query(`INSERT INTO portefeuilles (membre_id) VALUES ($1)`, [id]);
    return id;
  }

  /** Groupe lancé de 5 membres à 10 000 ; `m[i]` reçoit au tour i + 1. */
  async function groupeLance(cotisation = 10_000) {
    const m: number[] = [];
    for (const nom of ['Koffi', 'Bio', 'Awa', 'Dossa', 'Enagnon']) {
      m.push(await creerMembre(nom));
    }
    const versionRegles = REGLES_GROUPE.version;
    const g = await groupes.creer(m[0], {
      nom: 'Marché',
      nombreMains: 5,
      cotisation,
      rythme: RythmeGroupe.SEMAINE,
      modeOrdre: ModeOrdreGroupe.CHOISI,
      dateDepart: ajouterJours(aujourdhui, 30),
      mesMains: 1,
      versionRegles,
    });
    for (const id of m.slice(1)) {
      await groupes.rejoindre(id, {
        code: g.codeInvitation!,
        mesMains: 1,
        versionRegles,
      });
    }
    await groupes.proposerOrdre(g.id, m[0], m);
    for (const id of m.slice(1)) await groupes.accepterOrdre(g.id, id, m);
    await groupes.lancer(g.id, m[0]);
    // Messages de la formation (ordre proposé, accepté) : testés ailleurs.
    await ds.query(`DELETE FROM notifications WHERE groupe_id = $1`, [g.id]);
    return { id: g.id, m };
  }

  /** Fait comme si la date du tour était `date`. */
  const dater = (groupeId: number, numero: number, date: string) =>
    ds.query(
      `UPDATE tours_groupe SET date_echeance = $3 WHERE groupe_id = $1 AND numero = $2`,
      [groupeId, numero, date],
    );
  const hier = ajouterJours(aujourdhui, -1);

  const confirmer = (id: number) =>
    ds.transaction((manager) => transactions.confirmer(id, manager));

  async function payer(groupeId: number, membreId: number, tours: number[]) {
    const { transaction } = await versements.creer(groupeId, membreId, {
      tours,
    });
    await confirmer(transaction.id);
    return transaction;
  }

  async function soldeGroupe(membreId: number): Promise<number> {
    const [{ solde }] = await ds.query<{ solde: number }[]>(
      `SELECT solde_groupe AS solde FROM portefeuilles WHERE membre_id = $1`,
      [membreId],
    );
    return solde;
  }

  const messages = async (membreId: number) =>
    (
      await ds.query<{ message: string }[]>(
        `SELECT message FROM notifications WHERE membre_id = $1 ORDER BY id`,
        [membreId],
      )
    ).map((n) => n.message);

  const jeton = (membreId: number) =>
    jwt.sign(
      { sub: membreId },
      {
        audience: 'tontine-retrait',
        expiresIn: 300,
        jwtid: `j${Date.now()}${++compteur}`,
      },
    );

  /** Argent entré = soldes + tours ouverts + commissions + retraits. */
  async function verifierComptes(groupeId: number): Promise<void> {
    const [l] = await ds.query<Record<string, string>[]>(
      `SELECT
        (SELECT COALESCE(SUM(montant - frais_fedapay), 0) FROM transactions
          WHERE groupe_id = $1 AND type = 'depot' AND statut = 'reussi') AS entre,
        (SELECT COALESCE(SUM(CASE WHEN type IN ('cagnotte_groupe','trop_percu_groupe') THEN montant
                                  WHEN type IN ('commission_groupe','dette_groupe') THEN -montant ELSE 0 END), 0)
           FROM ecritures_comptables WHERE groupe_id = $1) AS membres,
        (SELECT COALESCE(SUM(e.montant_paye), 0) FROM echeances_groupe e
           JOIN tours_groupe t ON t.id = e.tour_id
          WHERE t.groupe_id = $1 AND t.statut = 'ouvert') AS attente,
        (SELECT COALESCE(SUM(c.montant), 0) FROM caisse_application c
           JOIN ecritures_comptables e ON e.id = c.ecriture_comptable_id
          WHERE e.groupe_id = $1) AS commissions`,
      [groupeId],
    );
    expect(Number(l.membres) + Number(l.attente) + Number(l.commissions)).toBe(
      Number(l.entre),
    );
  }

  it('tour payé à temps : clôturé le jour prévu, cagnotte − 2,75 %', async () => {
    const { id, m } = await groupeLance();
    for (const membre of m) await payer(id, membre, [1]);
    // Payé en avance : l'argent attend la date.
    expect(await soldeGroupe(m[0])).toBe(0);
    await dater(id, 1, aujourdhui);
    const detail = await groupes.consulter(id, m[0]);
    expect(detail).toMatchObject({
      cagnotte: 50_000,
      commissionParTour: 1_375,
    });
    expect(detail.tours![0].argent).toEqual({
      statut: 'cloture',
      recu: 50_000,
      commission: 1_375,
      impayes: [],
      payesParAutrui: [],
    });
    expect(detail.argent).toMatchObject({ disponible: 48_625, mesRetards: 0 });
    expect(await soldeGroupe(m[0])).toBe(48_625);
    expect(await messages(m[0])).toEqual([
      expect.stringContaining('tu as reçu 48625 FCFA pour ton tour 1'),
    ]);
    // Rejouer ne donne rien de plus.
    await taches.mettreAJourGroupes();
    await groupes.consulter(id, m[0]);
    expect(await soldeGroupe(m[0])).toBe(48_625);
    await verifierComptes(id);
  });

  it('jour prévu sans que tout soit payé : clôture au dernier paiement, ou le lendemain', async () => {
    const { id, m } = await groupeLance();
    for (const membre of m.slice(0, 4)) await payer(id, membre, [1]);
    await dater(id, 1, aujourdhui);
    await groupes.consulter(id, m[0]);
    expect(await soldeGroupe(m[0])).toBe(0);
    await payer(id, m[4], [1]);
    expect(await soldeGroupe(m[0])).toBe(48_625);
  });

  it('retards : commission sur 50 000, rattrapage sans commission, dette déduite', async () => {
    const { id, m } = await groupeLance();
    // Tour 1 : une seule personne a payé.
    await payer(id, m[1], [1]);
    await dater(id, 1, hier);
    await taches.mettreAJourGroupes();
    expect(await soldeGroupe(m[0])).toBe(8_625);
    expect(await messages(m[2])).toEqual([
      expect.stringContaining('en retard pour le tour 1'),
    ]);
    // La part de Koffi dans son propre tour n'est pas une dette.
    expect((await groupes.detail(id, m[0])).argent!.mesRetards).toBe(0);
    await expect(
      versements.creer(id, m[0], { tours: [1] }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await payer(id, m[3], [1]);
    expect(await soldeGroupe(m[0])).toBe(18_625);

    // Awa doit 10 000 à Koffi : déduits de sa cagnotte du tour 3.
    for (const membre of m) await payer(id, membre, [2, 3]);
    await dater(id, 2, hier);
    await dater(id, 3, hier);
    await taches.mettreAJourGroupes();
    expect(await soldeGroupe(m[2])).toBe(38_625);
    expect(await soldeGroupe(m[0])).toBe(28_625);
    expect((await groupes.detail(id, m[2])).argent!.mesRetards).toBe(0);
    await verifierComptes(id);
  });

  it('paiement tardif d’une dette déjà déduite : rendu au payeur', async () => {
    const { id, m } = await groupeLance();
    await dater(id, 1, hier);
    await taches.mettreAJourGroupes();
    // Awa lance le paiement de son retard, l'annule, puis le valide plus tard.
    const { transaction } = await versements.creer(id, m[2], { tours: [1] });
    await ds
      .getRepository(Transaction)
      .update(transaction.id, { statut: StatutTransaction.ANNULE });
    await payer(id, m[0], [3]);
    await payer(id, m[1], [3]);
    await dater(id, 2, hier);
    await dater(id, 3, hier);
    await taches.mettreAJourGroupes();
    // 20 000 − 1 375 : paie Koffi (tour 1), puis 8 625 à Bio (tour 2).
    expect(await soldeGroupe(m[2])).toBe(0);
    await confirmer(transaction.id);
    // 10 000 rendus, dont 1 375 finissent de payer Bio.
    expect(await soldeGroupe(m[2])).toBe(8_625);
    expect((await groupes.detail(id, m[2])).argent!.mesRetards).toBe(0);
    await verifierComptes(id);
  });

  it('personne n’a payé à la date : commission sur le premier retard reçu', async () => {
    const { id, m } = await groupeLance();
    await dater(id, 1, hier);
    await taches.mettreAJourGroupes();
    expect(await messages(m[0])).toEqual([
      expect.stringContaining('personne n’a encore payé'),
    ]);
    await payer(id, m[3], [1]);
    expect(await soldeGroupe(m[0])).toBe(8_625);
    await payer(id, m[1], [1]);
    expect(await soldeGroupe(m[0])).toBe(18_625);
    const { tours } = await groupes.detail(id, m[0]);
    expect(tours![0].argent).toMatchObject({
      recu: 20_000,
      commission: 1_375,
    });
    await verifierComptes(id);
  });

  it('le créateur paie à la place d’un membre, même suspendu', async () => {
    const { id, m } = await groupeLance();
    const [chef, bio, awa, dossa] = m;
    const pour = (payeur: number, pourMembreId: number, tours: number[]) =>
      versements.creer(id, payeur, { tours, pourMembreId });

    await expect(pour(bio, awa, [1])).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      pour(chef, await creerMembre('Autre'), [1]),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(pour(chef, awa, [1, 2])).rejects.toThrow('pas les suivants');

    // Tours 1 et 2 passés, Awa n'a rien payé ; elle est suspendue.
    await payer(id, chef, [1, 2]);
    await payer(id, bio, [1, 2]);
    await payer(id, dossa, [1]);
    await dater(id, 1, hier);
    await dater(id, 2, hier);
    await taches.mettreAJourGroupes();
    await expect(pour(chef, awa, [3])).rejects.toThrow('sa part lui revient');
    await admin.changerStatut(chef, awa, { statut: StatutMembre.SUSPENDU });

    const { transaction } = await pour(chef, awa, [2]);
    expect(await soldeGroupe(bio)).toBe(18_625);
    await confirmer(transaction.id);
    expect(await soldeGroupe(bio)).toBe(28_625);
    // Il ne reste à Awa que le tour 1.
    const detail = await groupes.detail(id, awa);
    expect(detail.argent!.mesRetards).toBe(10_000);
    expect(detail.tours![1].argent!.payesParAutrui).toEqual([
      { membreId: awa, nom: 'Awa', payePar: 'Koffi' },
    ]);
    expect((await messages(awa)).at(-1)).toContain(
      'Koffi a payé 10000 FCFA à ta place (tour 2)',
    );
    const [{ description }] = await ds.query<{ description: string }[]>(
      `SELECT description FROM ecritures_comptables
        WHERE transaction_id = $1 AND type = 'cotisation_groupe'`,
      [transaction.id],
    );
    expect(description).toBe('Versement au groupe « Marché » pour Awa');

    // Dossa et le créateur paient la même part : le second est remboursé.
    const aide = await pour(chef, dossa, [2]);
    await payer(id, dossa, [2]);
    expect(await soldeGroupe(chef)).toBe(28_625);
    await confirmer(aide.transaction.id);
    expect(await soldeGroupe(bio)).toBe(38_625);
    expect(await soldeGroupe(chef)).toBe(38_625);
    await verifierComptes(id);
  });

  it('avant de payer : montant du serveur, tours payables, aide du créateur, accueil', async () => {
    const { id, m } = await groupeLance();
    const [chef, bio, awa] = m;
    const aFaire = (membreId: number) => groupes.aFaire(membreId);

    // Premier tour dans 30 jours : rien à montrer sur l'accueil.
    expect(await aFaire(bio)).toEqual([]);
    expect(await versements.apercu(id, bio, { tours: [1, 3] })).toEqual({
      montant: 20_000,
      frais: 0,
      total: 20_000,
    });
    await expect(
      versements.apercu(id, bio, { tours: [1], pourMembreId: awa }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      versements.apercu(id, await creerMembre('Autre'), { tours: [1] }),
    ).rejects.toBeInstanceOf(NotFoundException);

    // Sa part dans son propre tour n'est pas demandée.
    const duChef = (await groupes.detail(id, chef)).argent!;
    expect(duChef.mesVersements.map((v) => v.numero)).toEqual([2, 3, 4, 5]);
    expect(duChef.aPayerPourAutrui).toHaveLength(4);
    expect(duChef.aPayerPourAutrui![0].versements).toMatchObject([
      { numero: 1, reste: 10_000, enRetard: false },
    ]);
    expect((await groupes.detail(id, bio)).argent!.aPayerPourAutrui).toBeNull();

    // Tour proche, puis payé par tous sauf le bénéficiaire : clôturé le jour même.
    await dater(id, 1, ajouterJours(aujourdhui, 5));
    expect(await aFaire(bio)).toMatchObject([
      { groupeId: id, mesRetards: 0, prochain: { numero: 1, reste: 10_000 } },
    ]);
    for (const membre of m.slice(1)) await payer(id, membre, [1]);
    await dater(id, 1, aujourdhui);
    await groupes.consulter(id, chef);
    expect(await soldeGroupe(chef)).toBe(38_625);
    expect(await aFaire(chef)).toMatchObject([
      { groupeId: id, disponible: 38_625, mesRetards: 0, prochain: null },
    ]);
    const notifs = await ds
      .getRepository(Notification)
      .findBy({ membre: { id: chef } });
    expect(notifs.map((n) => n.groupeId)).toEqual([id]);

    // Un retard se voit sur l'accueil et dans l'aide du créateur.
    await dater(id, 2, hier);
    await taches.mettreAJourGroupes();
    expect(await aFaire(awa)).toMatchObject([{ mesRetards: 10_000 }]);
    const aide = (await groupes.detail(id, chef)).argent!.aPayerPourAutrui!;
    expect(aide.find((a) => a.membreId === awa)!.versements).toMatchObject([
      { numero: 2, enRetard: true },
    ]);
    await verifierComptes(id);
  });

  it('création : même demande = même dépôt, tour en cours de paiement refusé, étranger refusé', async () => {
    const { id, m } = await groupeLance();
    const demande = { tours: [1], cleIdempotence: `cle-${Date.now()}` };
    const r = await Promise.all([
      versements.creer(id, m[1], demande),
      versements.creer(id, m[1], demande),
      versements.creer(id, m[1], { tours: [1] }),
    ]);
    expect(new Set(r.map((x) => x.transaction.id)).size).toBe(1);
    await expect(
      versements.creer(id, m[1], { tours: [1, 2] }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      versements.creer(id, await creerMembre('Autre'), { tours: [1] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      (await groupes.detail(id, m[1])).argent!.mesVersements[0],
    ).toMatchObject({ numero: 1, reste: 10_000, enAttente: true });
  });

  it('tout en même temps : confirmations doublées, clôtures et lectures, sans blocage', async () => {
    const { id, m } = await groupeLance();
    const crees = await Promise.all(
      m.map((membre) => versements.creer(id, membre, { tours: [1, 2] })),
    );
    await dater(id, 1, hier);
    await dater(id, 2, aujourdhui);
    await Promise.all([
      ...crees.flatMap(({ transaction: t }) => [
        confirmer(t.id),
        confirmer(t.id),
      ]),
      taches.mettreAJourGroupes(),
      groupes.consulter(id, m[0]),
      groupes.consulter(id, m[1]),
      versements.creer(id, m[3], { tours: [4] }),
    ]);
    await taches.mettreAJourGroupes();
    await verifierComptes(id);
    const soldes = await Promise.all(m.map(soldeGroupe));
    expect(soldes[0] + soldes[1]).toBe(97_250);
    expect(soldes.slice(2)).toEqual([0, 0, 0]);
  });

  it('retrait : un seul à la fois, jeton unique, cotisation intacte', async () => {
    const { id, m } = await groupeLance();
    for (const membre of m) await payer(id, membre, [1]);
    await dater(id, 1, aujourdhui);
    await groupes.consulter(id, m[0]);

    await expect(
      retraits.apercu(id, m[0], { montant: 48_626 }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(await retraits.apercu(id, m[0], { total: true })).toEqual({
      disponible: 48_625,
      montant: 48_625,
      frais: 0,
      netEstime: 48_625,
      estRealisable: true,
    });
    const essais = await Promise.allSettled(
      [1, 2].map(() =>
        retraits.creer(id, m[0], {
          montant: 20_000,
          jetonRetrait: jeton(m[0]),
        }),
      ),
    );
    const reussis = essais.filter((e) => e.status === 'fulfilled');
    expect(reussis).toHaveLength(1);
    expect((await groupes.detail(id, m[0])).argent).toMatchObject({
      disponible: 28_625,
      retraitEnAttente: 20_000,
    });
    // Le retrait en attente du groupe ne touche pas la cotisation.
    await ds.query(
      `UPDATE portefeuilles SET solde_cotisation = 5000 WHERE membre_id = $1`,
      [m[0]],
    );
    expect((await portefeuilles.trouverMoi(m[0])).retirable).toBe(5_000);

    await confirmer(reussis[0].value.transaction.id);
    expect(await soldeGroupe(m[0])).toBe(28_625);
  });

  it('retrait au-dessus du plafond sans KYC : refusé dès l’aperçu', async () => {
    const { id, m } = await groupeLance(50_000);
    for (const membre of m) await payer(id, membre, [1]);
    await dater(id, 1, aujourdhui);
    await groupes.consulter(id, m[0]);
    await expect(
      retraits.apercu(id, m[0], { total: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      retraits.apercu(id, m[0], { montant: 100_000 }),
    ).resolves.toMatchObject({ estRealisable: true });
  });

  it('rappel deux jours avant, une seule fois, aux membres qui n’ont pas payé', async () => {
    const { id, m } = await groupeLance();
    await payer(id, m[1], [1]);
    await dater(id, 1, ajouterJours(aujourdhui, 2));
    await taches.mettreAJourGroupes();
    await taches.mettreAJourGroupes();
    expect(await messages(m[1])).toEqual([]);
    expect(await messages(m[2])).toEqual([
      expect.stringContaining('10000 FCFA à payer pour le tour 1'),
    ]);
  });

  it('fin du groupe : terminé, retards encore payables, compte non clôturable', async () => {
    const { id, m } = await groupeLance();
    for (const membre of m.slice(0, 4))
      await payer(id, membre, [1, 2, 3, 4, 5]);
    for (const n of [1, 2, 3, 4, 5]) await dater(id, n, hier);
    await taches.mettreAJourGroupes();
    const detail = await groupes.detail(id, m[4]);
    expect(detail.statut).toBe(StatutGroupe.TERMINE);
    // 40 000 − 1 375 reçus au tour 5 : tours 1 à 3 réglés, 1 375 dus au 4.
    expect(detail.argent).toMatchObject({ mesRetards: 1_375, disponible: 0 });

    const adminId = await creerMembre('Admin');
    const cloturer = (membreId: number) =>
      admin.changerStatut(adminId, membreId, { statut: StatutMembre.CLOTURE });
    await expect(cloturer(m[4])).rejects.toThrow('retards');
    await payer(id, m[4], [4]);
    await expect(cloturer(m[4])).resolves.toEqual({
      statut: StatutMembre.CLOTURE,
    });
    await expect(cloturer(m[3])).rejects.toThrow('argent');
    await verifierComptes(id);
  });

  it('site admin : argent des groupes, commission dans les revenus', async () => {
    const avant = (await admin.tableauDeBord()).soldes;
    const { id, m } = await groupeLance();
    for (const membre of m) await payer(id, membre, [1, 2]);
    await dater(id, 1, aujourdhui);
    await groupes.consulter(id, m[0]);
    const apres = (await admin.tableauDeBord()).soldes;
    expect(apres.groupe - avant.groupe).toBe(48_625);
    expect(apres.groupeEnCours - avant.groupeEnCours).toBe(50_000);
    const { parType } = await revenus.resume({});
    expect(parType.commission_groupe).toBeGreaterThanOrEqual(1_375);
    const liste = await admin.listerTransactions({
      page: 1,
      limite: 5,
      membreId: m[0],
    });
    expect(liste.elements[0].groupe).toMatchObject({ id, nom: 'Marché' });
  });

  it('site admin : liste et détail des groupes, retards, sans code d’invitation', async () => {
    const { id, m } = await groupeLance();
    // Tour 1 : Bio paie, les trois autres sont en retard de 10 000.
    await payer(id, m[1], [1]);
    await dater(id, 1, hier);

    // Ouvrir le groupe clôture le tour arrivé à sa date.
    const detail = await groupesAdmin.detail(id);
    expect(detail).toMatchObject({
      nom: 'Marché',
      statut: StatutGroupe.LANCE,
      cagnotte: 50_000,
      retards: 30_000,
      createur: { id: m[0], nom: 'Koffi' },
    });
    expect(
      detail.membres.map((x) => [x.membreId, x.retards, x.disponible]),
    ).toEqual([
      [m[0], 0, 8_625],
      [m[1], 0, 0],
      [m[2], 10_000, 0],
      [m[3], 10_000, 0],
      [m[4], 10_000, 0],
    ]);
    expect(detail.tours![0]).toMatchObject({
      membreId: m[0],
      argent: { statut: 'cloture', recu: 10_000, commission: 1_375 },
    });
    expect(detail.tours![0].argent!.impayes.map((i) => i.membreId)).toEqual(
      m.slice(2),
    );
    const [{ code }] = await ds.query<{ code: string }[]>(
      `SELECT code_invitation AS code FROM groupes WHERE id = $1`,
      [id],
    );
    expect(JSON.stringify(detail)).not.toContain(code);

    const page = { page: 1, limite: 100 };
    const liste = await groupesAdmin.lister({ ...page, retards: 'oui' });
    const ligne = liste.elements.find((g) => g.id === id);
    expect(ligne).toMatchObject({
      mainsPrises: 5,
      nombreMembres: 5,
      toursClotures: 1,
      retards: 30_000,
      membresEnRetard: 3,
    });
    expect(ligne!.prochainTour).toBe(detail.tours![1].date);
    expect(JSON.stringify(liste)).not.toContain(code);

    // Retards payés : le groupe sort du filtre, mais reste dans la liste.
    for (const membre of m.slice(2)) await payer(id, membre, [1]);
    const ids = async (f: object) =>
      (await groupesAdmin.lister({ ...page, ...f })).elements.map((g) => g.id);
    expect(await ids({ retards: 'oui' })).not.toContain(id);
    expect(await ids({ recherche: 'march', statut: 'lance' })).toContain(id);
    expect(await ids({ statut: 'annule' })).not.toContain(id);
    expect(await ids({ recherche: 'introuvable' })).toEqual([]);
    await expect(groupesAdmin.detail(999_999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('site admin : groupes d’un membre et transactions d’un groupe', async () => {
    const { id, m } = await groupeLance();
    await payer(id, m[1], [1]);
    await dater(id, 1, hier);
    await taches.mettreAJourGroupes();
    expect((await admin.ficheMembre(m[2])).groupes).toEqual([
      {
        id,
        nom: 'Marché',
        statut: 'lance',
        nombreMains: 1,
        estCreateur: false,
        retards: 10_000,
      },
    ]);
    expect((await admin.ficheMembre(m[0])).groupes[0]).toMatchObject({
      estCreateur: true,
      retards: 0,
    });
    const { elements, total } = await admin.listerTransactions({
      page: 1,
      limite: 20,
      groupeId: id,
    });
    expect(total).toBe(1);
    expect(elements[0].membre).toMatchObject({ id: m[1] });
  });
});
