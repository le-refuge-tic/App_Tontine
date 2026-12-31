import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  IsNull,
  ObjectLiteral,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { randomInt } from 'crypto';
import * as bcrypt from 'bcrypt';
import { Membre } from '../membre/entities/membre.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { Epargne } from '../epargne/entities/epargne.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import { JetonRafraichissementService } from '../jeton-rafraichissement/jeton-rafraichissement.service';
import {
  Role,
  StatutCycle,
  StatutJourCotisation,
  StatutMembre,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { ActionAdmin, TypeActionAdmin } from './entities/action-admin.entity';
import {
  EtatKyc,
  lireEtatKyc,
  STATUT_KYC_MEMBRE,
  StatutKycMembre,
} from '../kyc/etat-kyc.util';
import { AdhesionGroupe } from '../groupe/entities/adhesion-groupe.entity';
import { aDesRetardsDeGroupe } from '../groupe/argent-groupe';
import { EcheanceGroupe } from '../groupe/entities/echeance-groupe.entity';
import { GroupeDuMembre, lireGroupesDuMembre } from '../groupe/lecture-groupes';
import { StatutTourGroupe } from '../groupe/entities/tour-groupe.entity';
import { StatutGroupe } from '../groupe/entities/groupe.entity';
import { Pays } from '../pays/entities/pays.entity';
import {
  filtrerMembres,
  filtrerTransactions,
  SOLDE_TOTAL,
} from './filtres-admin';
import {
  ChangerStatutMembreDto,
  FiltresTransactionsDto,
  PageResultat,
  RechercheActionsDto,
  RechercheMembresDto,
  RechercheTransactionsDto,
} from './dto/admin.dto';

/**
 * Ajoute à une requête de transactions (alias `tx`) le cycle d'un retrait de
 * cotisation, sans le reste du cycle. Null pour les dépôts et les projets.
 */
export function joindreCycleRetrait<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
): SelectQueryBuilder<T> {
  return qb
    .leftJoin('tx.cycle', 'cy')
    .addSelect([
      'cy.id',
      'cy.numero',
      'cy.dateDebut',
      'cy.dateFin',
      'cy.statut',
      'cy.fermeLe',
    ]);
}

/** Longueur du mot de passe temporaire. */
const LONGUEUR_MOT_DE_PASSE_TEMPORAIRE = 10;
/** Caractères sans ambiguïté de lecture (pas de 0/O, 1/l/I). */
const LETTRES = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
const CHIFFRES = '23456789';

/** Membre d'une liste. `solde` : cotisation, projets et groupes. */
export type MembreListe = Membre & { solde: number; kyc: StatutKycMembre };

interface Total {
  nombre: number;
  montant: number;
}

export interface TotauxDevise {
  /** Code ISO (« XOF »). */
  devise: string;
  symbole: string;
  depots: { reussis: Total; enAttente: Total };
  retraits: { reussis: Total; enAttente: Total };
}

const totauxVides = (devise: string, symbole: string): TotauxDevise => {
  const rien = () => ({
    reussis: { nombre: 0, montant: 0 },
    enAttente: { nombre: 0, montant: 0 },
  });
  return { devise, symbole, depots: rien(), retraits: rien() };
};

export interface TableauDeBordAdmin {
  membres: Record<string, number>;
  soldes: {
    cotisation: number;
    epargne: number;
    bloque: number;
    /** Reçu d'un groupe, pas encore retiré. */
    groupe: number;
    /** Payé pour des tours pas encore clôturés. */
    groupeEnCours: number;
  };
  caisseApplication: Record<string, number>;
  transactionsEnAttente: { nombre: number; montant: number };
}

export interface FicheMembreAdmin {
  membre: Membre;
  portefeuille: Portefeuille | null;
  cycleEnCours: Cycle | null;
  /** Jours payés du cycle en cours (coefficients compris, sur 31). Null sans cycle. */
  avancementCycle: { joursPayes: number; joursTotal: number } | null;
  projets: Epargne[];
  /** Tontines de groupe dont il fait partie. */
  groupes: GroupeDuMembre[];
  /** Vérification d'identité : état du dossier le plus récent. */
  kyc: EtatKyc;
  blocage: {
    tentativesConnexionEchouees: number;
    connexionBloqueeJusqua: Date | null;
    tentativesCodeRetraitEchouees: number;
    codeRetraitBloqueJusqua: Date | null;
    codeRetraitDefini: boolean;
  };
}

/** Génère un mot de passe temporaire qui respecte la règle (lettre + chiffre). */
export function genererMotDePasseTemporaire(): string {
  const tous = LETTRES + CHIFFRES;
  const caracteres = [
    LETTRES[randomInt(LETTRES.length)],
    CHIFFRES[randomInt(CHIFFRES.length)],
  ];
  while (caracteres.length < LONGUEUR_MOT_DE_PASSE_TEMPORAIRE) {
    caracteres.push(tous[randomInt(tous.length)]);
  }
  // Mélange (Fisher-Yates) pour ne pas toujours commencer par une lettre.
  for (let i = caracteres.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}

/**
 * Module admin minimal : consultation (tableau de bord, membres, transactions)
 * et actions de support (déblocage, réinitialisations, statut). Chaque action
 * est journalisée dans `actions_admin`, dans la même transaction que la
 * modification. Aucun secret n'est jamais journalisé.
 */
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    private readonly jetons: JetonRafraichissementService,
    private readonly config: ConfigService,
  ) {}

  // ── Consultation ─────────────────────────────────────────────────────────

  async tableauDeBord(): Promise<TableauDeBordAdmin> {
    const manager = this.membreRepo.manager;

    const [parStatut, soldes, groupeEnCours, caisse, enAttente] =
      await Promise.all([
        manager
          .getRepository(Membre)
          .createQueryBuilder('m')
          .select('m.statut', 'statut')
          .addSelect('COUNT(*)', 'nombre')
          .where('m.role = :role', { role: Role.MEMBRE })
          .groupBy('m.statut')
          .getRawMany<{ statut: string; nombre: string }>(),
        manager
          .getRepository(Portefeuille)
          .createQueryBuilder('p')
          .select('COALESCE(SUM(p.soldeCotisation), 0)', 'cotisation')
          .addSelect('COALESCE(SUM(p.soldeEpargne), 0)', 'epargne')
          .addSelect('COALESCE(SUM(p.soldeBloque), 0)', 'bloque')
          .addSelect('COALESCE(SUM(p.soldeGroupe), 0)', 'groupe')
          .getRawOne<{
            cotisation: string;
            epargne: string;
            bloque: string;
            groupe: string;
          }>(),
        manager
          .getRepository(EcheanceGroupe)
          .createQueryBuilder('eg')
          .innerJoin('eg.tour', 't')
          .select('COALESCE(SUM(eg.montantPaye), 0)', 'total')
          .where('t.statut = :ouvert', { ouvert: StatutTourGroupe.OUVERT })
          .getRawOne<{ total: string }>(),
        manager
          .getRepository(CaisseApplication)
          .createQueryBuilder('c')
          .select('c.source', 'source')
          .addSelect('COALESCE(SUM(c.montant), 0)', 'total')
          .groupBy('c.source')
          .getRawMany<{ source: string; total: string }>(),
        this.txRepo
          .createQueryBuilder('tx')
          .select('COUNT(*)', 'nombre')
          .addSelect('COALESCE(SUM(tx.montant), 0)', 'montant')
          .where('tx.statut = :statut', {
            statut: StatutTransaction.EN_ATTENTE,
          })
          .getRawOne<{ nombre: string; montant: string }>(),
      ]);

    return {
      membres: Object.fromEntries(
        parStatut.map((l) => [l.statut, Number(l.nombre)]),
      ),
      soldes: {
        cotisation: Number(soldes?.cotisation ?? 0),
        epargne: Number(soldes?.epargne ?? 0),
        bloque: Number(soldes?.bloque ?? 0),
        groupe: Number(soldes?.groupe ?? 0),
        groupeEnCours: Number(groupeEnCours?.total ?? 0),
      },
      caisseApplication: Object.fromEntries(
        caisse.map((l) => [l.source, Number(l.total)]),
      ),
      transactionsEnAttente: {
        nombre: Number(enAttente?.nombre ?? 0),
        montant: Number(enAttente?.montant ?? 0),
      },
    };
  }

  /** Membres avec leur argent (cotisation, projets, groupes) et l'état de leur identité. */
  async listerMembres(
    f: RechercheMembresDto,
  ): Promise<PageResultat<MembreListe>> {
    const qb = filtrerMembres(
      this.membreRepo.createQueryBuilder('m').leftJoin('m.portefeuille', 'pf'),
      f,
    );
    // `limit` et non `take` : une seule ligne par membre, et les valeurs
    // calculées restent alignées sur les membres.
    const [{ entities, raw }, total] = await Promise.all([
      qb
        .clone()
        .addSelect(SOLDE_TOTAL, 'solde')
        .addSelect(STATUT_KYC_MEMBRE, 'kyc')
        .offset((f.page - 1) * f.limite)
        .limit(f.limite)
        .getRawAndEntities<{ solde: number; kyc: StatutKycMembre }>(),
      qb.getCount(),
    ]);
    const elements = entities.map((m, i) =>
      Object.assign(m, { solde: Number(raw[i].solde), kyc: raw[i].kyc }),
    );
    return { elements, total, page: f.page, limite: f.limite };
  }

  async ficheMembre(id: number): Promise<FicheMembreAdmin> {
    const membre = await this.membreRepo
      .createQueryBuilder('m')
      .addSelect('m.codeRetrait')
      .where('m.id = :id', { id })
      .getOne();
    if (!membre) throw new NotFoundException(`Membre introuvable : ${id}.`);
    const { codeRetrait, ...membreSansSecret } = membre;

    const manager = this.membreRepo.manager;
    const [portefeuille, enCours, projets, kyc, groupes] = await Promise.all([
      manager
        .getRepository(Portefeuille)
        .createQueryBuilder('p')
        .where('p.membre_id = :id', { id })
        .getOne(),
      manager
        .getRepository(Cycle)
        .createQueryBuilder('c')
        .innerJoin('c.souscription', 's')
        .where('s.membre_id = :id', { id })
        .andWhere('c.statut = :statut', { statut: StatutCycle.EN_COURS })
        .orderBy('c.date_fin', 'DESC')
        .getOne()
        .then(async (cycle) => ({
          cycle,
          avancement: cycle ? await this.avancement(manager, cycle.id) : null,
        })),
      manager
        .getRepository(Epargne)
        .createQueryBuilder('e')
        .where('e.membre_id = :id', { id })
        .orderBy('e.id', 'DESC')
        .getMany(),
      lireEtatKyc(manager, id),
      lireGroupesDuMembre(manager, id),
    ]);

    return {
      membre: membreSansSecret as Membre,
      portefeuille,
      cycleEnCours: enCours.cycle,
      avancementCycle: enCours.avancement,
      projets,
      groupes,
      kyc,
      blocage: {
        tentativesConnexionEchouees: membre.tentativesConnexionEchouees,
        connexionBloqueeJusqua: membre.connexionBloqueeJusqua,
        tentativesCodeRetraitEchouees: membre.tentativesCodeRetraitEchouees,
        codeRetraitBloqueJusqua: membre.codeRetraitBloqueJusqua,
        codeRetraitDefini: codeRetrait !== null && codeRetrait !== undefined,
      },
    };
  }

  async listerTransactions(
    f: RechercheTransactionsDto,
  ): Promise<PageResultat<Transaction>> {
    const qb = joindreCycleRetrait(
      this.txRepo
        .createQueryBuilder('tx')
        .leftJoin('tx.membre', 'm')
        .addSelect(['m.id', 'm.nom', 'm.phone', 'm.codePays'])
        .leftJoin('tx.epargne', 'e')
        .addSelect(['e.id', 'e.nom'])
        .leftJoin('tx.groupe', 'gr')
        .addSelect(['gr.id', 'gr.nom'])
        .leftJoin('tx.moyenPaiement', 'mp')
        .addSelect(['mp.id', 'mp.libelle']),
    )
      .orderBy('tx.dateOperation', 'DESC')
      .addOrderBy('tx.id', 'DESC');
    filtrerTransactions(qb, f);
    const [elements, total] = await qb
      .skip((f.page - 1) * f.limite)
      .take(f.limite)
      .getManyAndCount();
    return { elements, total, page: f.page, limite: f.limite };
  }

  /** Totaux de toutes les transactions filtrées (pas seulement la page), par devise. */
  async totauxTransactions(f: FiltresTransactionsDto): Promise<TotauxDevise[]> {
    const lignes = await filtrerTransactions(
      this.txRepo
        .createQueryBuilder('tx')
        .innerJoin('tx.membre', 'm')
        .innerJoin(Pays, 'p', 'p.code = m.code_pays')
        .select('p.codeDevise', 'devise')
        .addSelect('MIN(p.symboleDevise)', 'symbole')
        .addSelect('tx.type', 'type')
        .addSelect('tx.statut', 'statut')
        .addSelect('COUNT(*)', 'nombre')
        .addSelect('SUM(tx.montant)', 'montant')
        .groupBy('p.codeDevise')
        .addGroupBy('tx.type')
        .addGroupBy('tx.statut')
        .orderBy('p.codeDevise'),
      f,
    ).getRawMany<{
      devise: string;
      symbole: string;
      type: TypeTransaction;
      statut: StatutTransaction;
      nombre: string;
      montant: string;
    }>();
    const totaux = new Map<string, TotauxDevise>();
    for (const l of lignes) {
      const t = totaux.get(l.devise) ?? totauxVides(l.devise, l.symbole);
      totaux.set(l.devise, t);
      const sens = l.type === TypeTransaction.DEPOT ? t.depots : t.retraits;
      const total = { nombre: Number(l.nombre), montant: Number(l.montant) };
      if (l.statut === StatutTransaction.REUSSI) sens.reussis = total;
      if (l.statut === StatutTransaction.EN_ATTENTE) sens.enAttente = total;
    }
    return [...totaux.values()];
  }

  /** Journal des actions d'administration, la plus récente d'abord. */
  async listerActions(
    f: RechercheActionsDto,
  ): Promise<PageResultat<ActionAdmin>> {
    const qb = this.membreRepo.manager
      .getRepository(ActionAdmin)
      .createQueryBuilder('a')
      .leftJoin('a.admin', 'adm')
      .addSelect(['adm.id', 'adm.nom'])
      .leftJoin('a.membreCible', 'm')
      .addSelect(['m.id', 'm.nom', 'm.phone'])
      .orderBy('a.dateAction', 'DESC')
      .addOrderBy('a.id', 'DESC');
    if (f.membreId) {
      qb.andWhere('a.membre_cible_id = :membreId', { membreId: f.membreId });
    }
    if (f.action) qb.andWhere('a.action = :action', { action: f.action });
    if (f.du) qb.andWhere('a.dateAction >= :du', { du: f.du });
    if (f.au)
      qb.andWhere(`a.dateAction < (:au::date + INTERVAL '1 day')`, {
        au: f.au,
      });
    const [elements, total] = await qb
      .skip((f.page - 1) * f.limite)
      .take(f.limite)
      .getManyAndCount();
    return { elements, total, page: f.page, limite: f.limite };
  }

  // ── Actions (journalisées) ───────────────────────────────────────────────

  /** Remet à zéro les essais ratés (connexion et code de retrait). */
  async debloquer(
    adminId: number,
    membreId: number,
  ): Promise<{ message: string }> {
    await this.membreRepo.manager.transaction(async (manager) => {
      await this.chargerCible(manager, membreId, { autoriserAdmin: true });
      await manager.getRepository(Membre).update(membreId, {
        tentativesConnexionEchouees: 0,
        connexionBloqueeJusqua: null,
        tentativesCodeRetraitEchouees: 0,
        codeRetraitBloqueJusqua: null,
      });
      await this.journaliser(
        manager,
        adminId,
        membreId,
        TypeActionAdmin.DEBLOQUER,
      );
    });
    return { message: 'Compte débloqué.' };
  }

  /**
   * Remplace le mot de passe par un mot de passe temporaire, renvoyé UNE SEULE
   * FOIS à l'admin (jamais journalisé). Toutes les sessions du membre sont fermées.
   */
  async reinitialiserMotDePasse(
    adminId: number,
    membreId: number,
  ): Promise<{ motDePasseTemporaire: string }> {
    const motDePasseTemporaire = genererMotDePasseTemporaire();
    const rounds = this.config.get<number>('bcrypt.rounds') ?? 12;
    const hash = await bcrypt.hash(motDePasseTemporaire, rounds);
    await this.membreRepo.manager.transaction(async (manager) => {
      await this.chargerCible(manager, membreId);
      await manager.getRepository(Membre).update(membreId, {
        password: hash,
        tentativesConnexionEchouees: 0,
        connexionBloqueeJusqua: null,
      });
      await this.journaliser(
        manager,
        adminId,
        membreId,
        TypeActionAdmin.REINITIALISER_MOT_DE_PASSE,
      );
    });
    await this.jetons.revoquerTousPourMembre(membreId);
    return { motDePasseTemporaire };
  }

  /** Efface le code de retrait : le membre devra en définir un nouveau. */
  async reinitialiserCodeRetrait(
    adminId: number,
    membreId: number,
  ): Promise<{ message: string }> {
    await this.membreRepo.manager.transaction(async (manager) => {
      await this.chargerCible(manager, membreId);
      await manager.getRepository(Membre).update(membreId, {
        codeRetrait: null,
        tentativesCodeRetraitEchouees: 0,
        codeRetraitBloqueJusqua: null,
      });
      await this.journaliser(
        manager,
        adminId,
        membreId,
        TypeActionAdmin.REINITIALISER_CODE_RETRAIT,
      );
    });
    return {
      message: 'Code de retrait effacé. Le membre doit en définir un nouveau.',
    };
  }

  /**
   * Suspendre, réactiver ou clôturer un membre. La clôture remplace la
   * suppression (le grand livre reste intact) et exige des soldes à zéro et
   * aucune transaction en attente. Suspension et clôture ferment les sessions.
   */
  async changerStatut(
    adminId: number,
    membreId: number,
    dto: ChangerStatutMembreDto,
  ): Promise<{ statut: StatutMembre }> {
    if (adminId === membreId) {
      throw new ForbiddenException(
        'Un administrateur ne peut pas changer son propre statut.',
      );
    }
    await this.membreRepo.manager.transaction(async (manager) => {
      const membre = await this.chargerCible(manager, membreId);
      if (membre.statut === StatutMembre.CLOTURE) {
        throw new UnprocessableEntityException(
          'Ce compte est clôturé : son statut ne peut plus changer.',
        );
      }
      if (dto.statut === StatutMembre.CLOTURE) {
        await this.verifierCloturePossible(manager, membreId);
      }
      await manager
        .getRepository(Membre)
        .update(membreId, { statut: dto.statut });
      // Après la mise à jour, qui verrouille le membre : un groupe lancé au
      // même moment est alors forcément visible.
      if (dto.statut === StatutMembre.CLOTURE) {
        await this.refuserSiGroupeLance(manager, membreId);
      }
      await this.journaliser(
        manager,
        adminId,
        membreId,
        TypeActionAdmin.CHANGER_STATUT,
        {
          ancien: membre.statut,
          nouveau: dto.statut,
          motif: dto.motif ?? null,
        },
      );
    });
    if (dto.statut !== StatutMembre.ACTIF) {
      await this.jetons.revoquerTousPourMembre(membreId);
    }
    return { statut: dto.statut };
  }

  // ── Outils internes ──────────────────────────────────────────────────────

  private async avancement(
    manager: EntityManager,
    cycleId: number,
  ): Promise<{ joursPayes: number; joursTotal: number }> {
    const ligne = await manager
      .getRepository(JourCotisation)
      .createQueryBuilder('j')
      .select('COALESCE(SUM(j.coefficient), 0)', 'total')
      .addSelect(
        'COALESCE(SUM(CASE WHEN j.statut IN (:...payes) THEN j.coefficient ELSE 0 END), 0)',
        'payes',
      )
      .where('j.cycle_id = :cycleId', { cycleId })
      .setParameter('payes', [
        StatutJourCotisation.PAYE,
        StatutJourCotisation.RATTRAPE,
      ])
      .getRawOne<{ total: string; payes: string }>();
    return {
      joursPayes: Number(ligne?.payes ?? 0),
      joursTotal: Number(ligne?.total ?? 0),
    };
  }

  /** Charge le membre visé. Refuse d'agir sur un compte admin (sauf déblocage). */
  private async chargerCible(
    manager: EntityManager,
    membreId: number,
    options: { autoriserAdmin?: boolean } = {},
  ): Promise<Membre> {
    const membre = await manager
      .getRepository(Membre)
      .findOneBy({ id: membreId });
    if (!membre)
      throw new NotFoundException(`Membre introuvable : ${membreId}.`);
    if (membre.role === Role.ADMIN && !options.autoriserAdmin) {
      throw new ForbiddenException(
        'Action impossible sur un compte administrateur.',
      );
    }
    return membre;
  }

  private async verifierCloturePossible(
    manager: EntityManager,
    membreId: number,
  ): Promise<void> {
    const portefeuille = await manager
      .getRepository(Portefeuille)
      .createQueryBuilder('p')
      .where('p.membre_id = :membreId', { membreId })
      .getOne();
    const soldeRestant =
      (portefeuille?.soldeCotisation ?? 0) +
      (portefeuille?.soldeEpargne ?? 0) +
      (portefeuille?.soldeBloque ?? 0) +
      (portefeuille?.soldeGroupe ?? 0);
    if (soldeRestant > 0) {
      throw new UnprocessableEntityException(
        'Clôture impossible : le membre a encore de l’argent (cotisation, projets, groupes ou fonds bloqués).',
      );
    }
    const enAttente = await manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .where('tx.membre_id = :membreId', { membreId })
      .andWhere('tx.statut = :statut', { statut: StatutTransaction.EN_ATTENTE })
      .getCount();
    if (enAttente > 0) {
      throw new UnprocessableEntityException(
        'Clôture impossible : une transaction est encore en attente.',
      );
    }
  }

  /** Un groupe lancé compte sur ses membres jusqu'au dernier tour. */
  private async refuserSiGroupeLance(
    manager: EntityManager,
    membreId: number,
  ): Promise<void> {
    const engage = await manager.getRepository(AdhesionGroupe).existsBy({
      membre: { id: membreId },
      quitteLe: IsNull(),
      groupe: { statut: StatutGroupe.LANCE },
    });
    if (engage) {
      throw new UnprocessableEntityException(
        'Clôture impossible : le membre fait partie d’une tontine de groupe lancée.',
      );
    }
    if (await aDesRetardsDeGroupe(manager, membreId)) {
      throw new UnprocessableEntityException(
        'Clôture impossible : il reste des retards à payer ou à recevoir dans une tontine de groupe.',
      );
    }
  }

  private async journaliser(
    manager: EntityManager,
    adminId: number,
    membreId: number,
    action: TypeActionAdmin,
    details: Record<string, unknown> | null = null,
  ): Promise<void> {
    const repo = manager.getRepository(ActionAdmin);
    await repo.save(
      repo.create({
        admin: { id: adminId },
        membreCible: { id: membreId },
        action,
        details,
      }),
    );
  }
}
