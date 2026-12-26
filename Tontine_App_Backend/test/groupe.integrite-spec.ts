/**
 * Tontine de groupe (lot 1) sur une VRAIE base PostgreSQL jetable : migration,
 * places, ordre, lancement, demandes simultanées. Même base et même commande
 * que `depots.integrite-spec.ts`.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AdminService } from '../src/admin/admin.service';
import { StatutMembre } from '../src/common/enums';
import { ajouterJours, dateLocaleISO } from '../src/common/utils/dates.util';
import { buildDataSourceOptions } from '../src/config/typeorm.config';
import * as calculGroupe from '../src/groupe/calcul-groupe';
import { dateDuTour } from '../src/groupe/calcul-groupe';
import { CreerGroupeDto } from '../src/groupe/dto/groupe.dto';
import { EcheanceGroupe } from '../src/groupe/entities/echeance-groupe.entity';
import {
  Groupe,
  ModeOrdreGroupe,
  RythmeGroupe,
  StatutGroupe,
} from '../src/groupe/entities/groupe.entity';
import { DetailGroupe, GroupeService } from '../src/groupe/groupe.service';
import { REGLES_GROUPE } from '../src/groupe/regles-groupe';
import { JetonRafraichissementService } from '../src/jeton-rafraichissement/jeton-rafraichissement.service';
import { Membre } from '../src/membre/entities/membre.entity';
import { ParametreSysteme } from '../src/parametre-systeme/entities/parametre-systeme.entity';
import { ParametreSystemeService } from '../src/parametre-systeme/parametre-systeme.service';
import { MoyenPaiement } from '../src/pays/entities/moyen-paiement.entity';
import { Pays } from '../src/pays/entities/pays.entity';
import { PaysService } from '../src/pays/pays.service';
import { Transaction } from '../src/transaction/entities/transaction.entity';

const versionRegles = REGLES_GROUPE.version;

describe('Tontine de groupe (PostgreSQL)', () => {
  let ds: DataSource;
  let service: GroupeService;
  let admin: AdminService;
  let compteur = 0;
  const aujourdhui = dateLocaleISO('Africa/Porto-Novo');
  const depart = ajouterJours(aujourdhui, 10);

  async function creerMembre(nom: string, pays = 'BJ'): Promise<number> {
    compteur += 1;
    const lignes: { id: number }[] = await ds.query(
      `INSERT INTO membres (nom, phone, password, code_pays) VALUES ($1, $2, 'x', $3) RETURNING id`,
      [nom, `grp${Date.now()}${compteur}`, pays],
    );
    return lignes[0].id;
  }

  const creerGroupe = (membreId: number, d: Partial<CreerGroupeDto> = {}) =>
    service.creer(membreId, {
      nom: 'Marché',
      nombreMains: 5,
      cotisation: 10_000,
      rythme: RythmeGroupe.MOIS,
      modeOrdre: ModeOrdreGroupe.TIRAGE,
      dateDepart: depart,
      mesMains: 1,
      versionRegles,
      ...d,
    });

  const rejoindre = (membreId: number, code: string, mesMains = 1) =>
    service.rejoindre(membreId, { code, mesMains, versionRegles });

  /** Groupe complet de 5 mains : créateur 2, a 2, b 1. */
  async function groupeComplet(modeOrdre: ModeOrdreGroupe) {
    const [createur, a, b] = [
      await creerMembre('Créateur'),
      await creerMembre('Awa'),
      await creerMembre('Bio'),
    ];
    const g = await creerGroupe(createur, { modeOrdre, mesMains: 2 });
    await rejoindre(a, g.codeInvitation!, 2);
    await rejoindre(b, g.codeInvitation!, 1);
    return { id: g.id, code: g.codeInvitation!, createur, a, b };
  }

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
    service = new GroupeService(
      ds.getRepository(Groupe),
      new ParametreSystemeService(ds.getRepository(ParametreSysteme)),
      new PaysService(
        ds.getRepository(Pays),
        ds.getRepository(MoyenPaiement),
        ds.getRepository(Membre),
      ),
    );
    admin = new AdminService(
      ds.getRepository(Membre),
      ds.getRepository(Transaction),
      {
        revoquerTousPourMembre: () => Promise.resolve(),
      } as unknown as JetonRafraichissementService,
      {} as ConfigService,
    );
  });

  afterAll(() => ds.destroy());

  it('règles : tailles et limites lues dans les paramètres', async () => {
    const regles = await service.regles();
    expect(regles.tailles).toEqual([
      { nombreMains: 2, maxMainsParPersonne: 1, cotisationMaximale: 500_000 },
      { nombreMains: 5, maxMainsParPersonne: 2, cotisationMaximale: 200_000 },
      { nombreMains: 10, maxMainsParPersonne: 5, cotisationMaximale: 100_000 },
      { nombreMains: 15, maxMainsParPersonne: 7, cotisationMaximale: 66_666 },
    ]);
  });

  it('aperçu : montants et dates du serveur, mêmes refus que la création', async () => {
    const membre = await creerMembre('Curieux');
    const demande = {
      nom: 'Marché',
      nombreMains: 5,
      cotisation: 10_000,
      rythme: RythmeGroupe.MOIS,
      modeOrdre: ModeOrdreGroupe.TIRAGE,
      dateDepart: depart,
      mesMains: 2,
    };
    expect(await service.apercu(membre, demande)).toEqual({
      cagnotte: 50_000,
      tauxCommission: 2.75,
      commissionParTour: 1_375,
      monVersementParTour: 20_000,
      dateDepart: depart,
      dateDernierTour: dateDuTour(depart, RythmeGroupe.MOIS, 5),
    });
    await expect(
      service.apercu(membre, { ...demande, mesMains: 3 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await service.lister(membre)).toEqual([]);
  });

  it('code d’invitation déjà pris : un autre est tiré, sans groupe en trop', async () => {
    const premier = await creerGroupe(await creerMembre('Premier'));
    const pris = premier.codeInvitation!;
    const second = await creerMembre('Second');
    const tirage = jest.spyOn(calculGroupe, 'genererCodeInvitation');
    try {
      tirage.mockReturnValueOnce(pris).mockReturnValueOnce(pris);
      const g = await creerGroupe(second);
      expect(tirage).toHaveBeenCalledTimes(3);
      expect(g.codeInvitation).not.toBe(pris);
      expect(await service.lister(second)).toHaveLength(1);

      // Jamais de boucle sans fin.
      tirage.mockClear().mockReturnValue(pris);
      await expect(creerGroupe(second)).rejects.toThrow('duplicate key');
      expect(tirage).toHaveBeenCalledTimes(5);
      expect(await service.lister(second)).toHaveLength(1);
    } finally {
      tirage.mockRestore();
    }
  });

  it('titre de fiabilité visible, jamais les points ni le numéro', async () => {
    const createur = await creerMembre('Créateur');
    const invite = await creerMembre('Awa');
    await ds.query(
      `INSERT INTO scores_fiabilite (membre_id, date, score, niveau, criteres)
       VALUES ($1, '2026-12-01', 90, 'tres_fiable', '[]'),
              ($1, '2026-12-02', 75, 'fiable', '[]')`,
      [createur],
    );
    const g = await creerGroupe(createur, { mesMains: 2 });
    const vu = await service.invitation(invite, g.codeInvitation!);
    expect(vu).toMatchObject({
      niveauCreateur: 'fiable',
      choixMains: [
        { nombreMains: 1, versementParTour: 10_000 },
        { nombreMains: 2, versementParTour: 20_000 },
      ],
    });
    const detail = await rejoindre(invite, g.codeInvitation!);
    expect(detail.membres.map((m) => m.niveau)).toEqual([
      'fiable',
      'en_construction',
    ]);
    const { phone } = await ds
      .getRepository(Membre)
      .findOneByOrFail({ id: createur });
    for (const reponse of [vu, detail]) {
      expect(JSON.stringify(reponse)).not.toContain(phone);
      expect(JSON.stringify(reponse)).not.toContain('"score"');
    }
  });

  it('création : montants calculés, code pour le créateur, limites refusées', async () => {
    const createur = await creerMembre('Créateur');
    const g = await creerGroupe(createur, { mesMains: 2 });
    expect(g).toMatchObject({
      statut: StatutGroupe.EN_FORMATION,
      mainsPrises: 2,
      mainsRestantes: 3,
      cagnotte: 50_000,
      monVersementParTour: 20_000,
      estCreateur: true,
      tours: null,
      dateDernierTour: dateDuTour(depart, RythmeGroupe.MOIS, 5),
      blocageLancement: 'Il reste 3 main(s) à prendre.',
    });
    expect(g.codeInvitation).toHaveLength(8);

    const refus: Partial<CreerGroupeDto>[] = [
      { nombreMains: 6 },
      { cotisation: 499 },
      { cotisation: 200_001 },
      { mesMains: 3 },
      { dateDepart: ajouterJours(aujourdhui, -1) },
      { dateDepart: ajouterJours(aujourdhui, 61) },
      { dateDepart: '2027-02-30' },
      { versionRegles: 'ancienne' },
    ];
    for (const d of refus) {
      await expect(creerGroupe(createur, d)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
  });

  it('invitation : code tolérant, sans liste des membres, pays contrôlé', async () => {
    const g = await creerGroupe(await creerMembre('Créateur'));
    const invite = await creerMembre('Invité');
    const code = g.codeInvitation!;
    const vue = await service.invitation(
      invite,
      `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`,
    );
    expect(vue).toMatchObject({ id: g.id, dejaMembre: false });
    expect(vue).not.toHaveProperty('membres');
    expect(JSON.stringify(vue)).not.toContain('phone');

    await expect(service.invitation(invite, 'ZZZZZZZZ')).rejects.toThrow(
      NotFoundException,
    );
    const togolais = await creerMembre('Kossi', 'TG');
    await expect(service.invitation(togolais, code)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(rejoindre(togolais, code)).rejects.toThrow(ForbiddenException);
  });

  it('un étranger au groupe ne voit rien et ne peut rien faire', async () => {
    const { id, a } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
    const autre = await creerMembre('Autre');
    await expect(service.detail(id, autre)).rejects.toThrow(NotFoundException);
    await expect(service.lancer(id, autre)).rejects.toThrow(NotFoundException);
    // Membre du groupe, mais pas créateur.
    await expect(service.lancer(id, a)).rejects.toThrow(ForbiddenException);
    await expect(service.annuler(id, a)).rejects.toThrow(ForbiddenException);
    expect((await service.detail(id, a)).codeInvitation).toBeNull();
    expect(await service.lister(autre)).toEqual([]);
    expect((await service.lister(a)).map((g) => g.id)).toEqual([id]);
  });

  it('entrer deux fois, prendre trop de mains, groupe complet : refusés', async () => {
    const { code, a } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
    await expect(rejoindre(a, code)).rejects.toThrow(ConflictException);
    await expect(rejoindre(await creerMembre('Trop'), code)).rejects.toThrow(
      'Ce groupe est complet.',
    );
    const g = await creerGroupe(await creerMembre('Créateur'));
    await expect(
      rejoindre(await creerMembre('Gourmand'), g.codeInvitation!, 3),
    ).rejects.toThrow(BadRequestException);
  });

  it('dernière place demandée par 5 personnes ensemble : une seule entre', async () => {
    const g = await creerGroupe(await creerMembre('Créateur'), {
      nombreMains: 2,
    });
    const invites = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => creerMembre(`Invité ${n}`)),
    );
    const resultats = await Promise.allSettled(
      invites.map((m) => rejoindre(m, g.codeInvitation!)),
    );
    expect(resultats.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const lignes: { total: string }[] = await ds.query(
      `SELECT SUM(nombre_mains) AS total FROM adhesions_groupe WHERE groupe_id = $1 AND quitte_le IS NULL`,
      [g.id],
    );
    expect(Number(lignes[0].total)).toBe(2);
  });

  it('sortir libère la place ; revenir est possible ; le créateur annule', async () => {
    const { id, code, createur, a, b } = await groupeComplet(
      ModeOrdreGroupe.TIRAGE,
    );
    await service.quitter(id, a);
    await expect(service.detail(id, a)).rejects.toThrow(NotFoundException);
    expect((await rejoindre(a, code, 1)).mainsPrises).toBe(4);

    const apres = await service.retirerMembre(id, createur, b);
    expect(apres.membres.map((m) => m.membreId)).toEqual([createur, a]);
    await expect(service.retirerMembre(id, createur, createur)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.quitter(id, createur)).rejects.toThrow(
      ConflictException,
    );

    expect((await service.annuler(id, createur)).statut).toBe(
      StatutGroupe.ANNULE,
    );
    await expect(rejoindre(b, code)).rejects.toThrow(NotFoundException);
    await expect(service.quitter(id, a)).rejects.toThrow('annulé');
  });

  /** Vérifie en base mains, tours et versements d'un groupe de 5 lancé. */
  async function verifierCalendrier(g: DetailGroupe) {
    expect(g.statut).toBe(StatutGroupe.LANCE);
    expect(g.codeInvitation).toBeNull();
    expect(g.tours!.map((t) => t.date)).toEqual(
      [1, 2, 3, 4, 5].map((n) => dateDuTour(depart, RythmeGroupe.MOIS, n)),
    );
    const echeances = await ds.getRepository(EcheanceGroupe).find({
      where: { tour: { groupe: { id: g.id } } },
    });
    expect(echeances).toHaveLength(25);
    expect(new Set(echeances.map((e) => e.montant))).toEqual(new Set([10_000]));
  }

  it('lancement au sort : tout est figé, un double appui ne lance qu’une fois', async () => {
    const { id, createur, a, b } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
    await expect(
      service.lancer(id, createur, ajouterJours(depart, 1)),
    ).rejects.toThrow('ne peut pas changer');
    const essais = await Promise.allSettled([
      service.lancer(id, createur),
      service.lancer(id, createur),
    ]);
    expect(essais.map((e) => e.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);

    const g = await service.detail(id, a);
    await verifierCalendrier(g);
    expect(g.tours!.map((t) => t.membreId).sort((x, y) => x - y)).toEqual(
      [createur, createur, a, a, b].sort((x, y) => x - y),
    );
    await expect(service.quitter(id, a)).rejects.toThrow('déjà lancé');
    await expect(service.annuler(id, createur)).rejects.toThrow('déjà lancé');
  });

  it('ordre choisi : accord de chacun, redemandé si l’ordre ou les membres changent', async () => {
    const { id, code, createur, a, b } = await groupeComplet(
      ModeOrdreGroupe.CHOISI,
    );
    await expect(service.lancer(id, createur)).rejects.toThrow('pas encore');
    await expect(
      service.proposerOrdre(id, createur, [createur, a, b, b, a]),
    ).rejects.toThrow(BadRequestException);

    const premier = [createur, createur, a, a, b];
    const second = [b, a, createur, a, createur];
    await service.proposerOrdre(id, createur, premier);
    await service.accepterOrdre(id, a, premier);
    let g = await service.proposerOrdre(id, createur, second);
    expect(g.membres.map((m) => m.ordreAccepte)).toEqual([true, false, false]);
    // « a » a encore l'ancien ordre à l'écran.
    await expect(service.accepterOrdre(id, a, premier)).rejects.toThrow(
      'a changé',
    );
    await service.accepterOrdre(id, a, second);
    await expect(service.lancer(id, createur)).rejects.toThrow('1 membre(s)');

    // Un départ puis un retour effacent l'ordre et les accords.
    await service.quitter(id, b);
    g = await rejoindre(b, code);
    expect(g.tours).toBeNull();
    expect(g.membres.some((m) => m.ordreAccepte)).toBe(false);

    await service.proposerOrdre(id, createur, second);
    await service.accepterOrdre(id, a, second);
    g = await service.accepterOrdre(id, b, second);
    expect(g.blocageLancement).toBeNull();
    g = await service.lancer(id, createur);
    await verifierCalendrier(g);
    expect(g.tours!.map((t) => t.membreId)).toEqual(second);
  });

  it('ordre proposé : chaque membre est prévenu ; dernier accord : le créateur, une seule fois', async () => {
    const { id, createur, a, b } = await groupeComplet(ModeOrdreGroupe.CHOISI);
    const messages = async (membreId: number) =>
      ds.query<{ message: string; groupe_id: number }[]>(
        `SELECT message, groupe_id FROM notifications WHERE membre_id = $1 ORDER BY id`,
        [membreId],
      );
    const ordre = [createur, a, b, a, createur];
    await service.proposerOrdre(id, createur, ordre);
    for (const membre of [a, b]) {
      expect(await messages(membre)).toEqual([
        {
          message: expect.stringContaining('accepte-le') as string,
          groupe_id: id,
        },
      ]);
    }
    await service.accepterOrdre(id, a, ordre);
    expect(await messages(createur)).toEqual([]);
    await service.accepterOrdre(id, b, ordre);
    // Accepter deux fois ne prévient pas deux fois.
    await service.accepterOrdre(id, b, ordre);
    expect(await messages(createur)).toEqual([
      {
        message: expect.stringContaining('Tu peux lancer') as string,
        groupe_id: id,
      },
    ]);
  });

  it('date de départ passée : nouvelle date obligatoire', async () => {
    const { id, createur } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
    await ds.getRepository(Groupe).update(id, {
      dateDepart: ajouterJours(aujourdhui, -3),
    });
    await expect(service.lancer(id, createur)).rejects.toThrow('est passée');
    const g = await service.lancer(id, createur, depart);
    expect(g.dateDepart).toBe(depart);
    await verifierCalendrier(g);
  });

  it('compte suspendu : lancement refusé ; groupe lancé : clôture refusée', async () => {
    const { id, createur, a, b } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
    await ds.getRepository(Membre).update(b, { statut: StatutMembre.SUSPENDU });
    await expect(service.lancer(id, createur)).rejects.toThrow('Bio');
    await ds.getRepository(Membre).update(b, { statut: StatutMembre.ACTIF });
    await service.lancer(id, createur);

    const adminId = await creerMembre('Admin');
    await expect(
      admin.changerStatut(adminId, a, { statut: StatutMembre.CLOTURE }),
    ).rejects.toThrow(UnprocessableEntityException);
    expect(await ds.getRepository(Membre).findOneBy({ id: a })).toMatchObject({
      statut: StatutMembre.ACTIF,
    });
  });

  it('lancement et clôture au même moment : jamais les deux', async () => {
    const adminId = await creerMembre('Admin');
    for (let i = 0; i < 5; i++) {
      const { id, createur, a } = await groupeComplet(ModeOrdreGroupe.TIRAGE);
      const resultats = await Promise.allSettled([
        service.lancer(id, createur),
        admin.changerStatut(adminId, a, { statut: StatutMembre.CLOTURE }),
      ]);
      expect(resultats.map((r) => r.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
    }
  });
});
