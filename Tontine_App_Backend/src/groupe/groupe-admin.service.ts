import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { PageResultat } from '../admin/dto/admin.dto';
import { StatutMembre } from '../common/enums';
import {
  lireEcheances,
  mettreAJourSiBesoin,
  soldesDansGroupe,
} from './argent-groupe';
import { RechercheGroupesDto } from './dto/groupe-admin.dto';
import { Groupe, StatutGroupe } from './entities/groupe.entity';
import { StatutTourGroupe } from './entities/tour-groupe.entity';
import {
  enCours,
  estDemarre,
  GroupeService,
  ResumeGroupe,
  TourAffiche,
} from './groupe.service';
import { RETARDS_GROUPE } from './lecture-groupes';
import { dettesDe, resteAPayer } from './repartition-groupe';

/** Ligne de la liste des groupes. */
export interface GroupeAdmin {
  id: number;
  nom: string;
  statut: StatutGroupe;
  codePays: string;
  cotisation: number;
  nombreMains: number;
  mainsPrises: number;
  nombreMembres: number;
  createur: { id: number; nom: string };
  toursClotures: number;
  /** Date du prochain tour (AAAA-MM-JJ) ; null avant le lancement ou à la fin. */
  prochainTour: string | null;
  retards: number;
  membresEnRetard: number;
}

export interface MembreGroupeAdmin {
  membreId: number;
  nom: string;
  statut: StatutMembre;
  nombreMains: number;
  estCreateur: boolean;
  ordreAccepte: boolean;
  /** Ce qu'il doit sur les tours clôturés. */
  retards: number;
  /** Ce qu'il peut retirer du groupe. */
  disponible: number;
  retraitEnAttente: number;
}

/** Détail pour l'administrateur : jamais le code d'invitation. */
export interface DetailGroupeAdmin extends ResumeGroupe {
  codePays: string;
  creeLe: Date;
  lanceLe: Date | null;
  annuleLe: Date | null;
  termineLe: Date | null;
  retards: number;
  membres: MembreGroupeAdmin[];
  tours: TourAffiche[] | null;
}

type Chiffres = Pick<
  GroupeAdmin,
  'nombreMembres' | 'toursClotures' | 'prochainTour' | 'membresEnRetard'
> & { id: number; mainsPrises: string; retards: string };

/** Groupes vus par l'administrateur : consultation seulement. */
@Injectable()
export class GroupeAdminService {
  constructor(
    @InjectRepository(Groupe)
    private readonly groupeRepo: Repository<Groupe>,
    private readonly groupes: GroupeService,
  ) {}

  /** Le plus récent d'abord. */
  async lister(f: RechercheGroupesDto): Promise<PageResultat<GroupeAdmin>> {
    const qb = this.groupeRepo
      .createQueryBuilder('g')
      .innerJoin('g.createur', 'c')
      .addSelect(['c.id', 'c.nom'])
      .orderBy('g.id', 'DESC');
    const recherche = f.recherche?.trim();
    if (recherche) {
      qb.andWhere('g.nom ILIKE :recherche', { recherche: `%${recherche}%` });
    }
    if (f.statut) qb.andWhere('g.statut = :statut', { statut: f.statut });
    if (f.retards) {
      qb.andWhere(`g.id IN (SELECT r.groupe_id FROM (${RETARDS_GROUPE}) r)`);
    }
    const [groupes, total] = await qb
      .skip((f.page - 1) * f.limite)
      .take(f.limite)
      .getManyAndCount();
    const chiffres = await this.lireChiffres(groupes.map((g) => g.id));
    return {
      elements: groupes.map((g) => {
        const c = chiffres.get(g.id)!;
        return {
          id: g.id,
          nom: g.nom,
          statut: g.statut,
          codePays: g.codePays,
          cotisation: g.cotisation,
          nombreMains: g.nombreMains,
          createur: { id: g.createur.id, nom: g.createur.nom },
          mainsPrises: Number(c.mainsPrises),
          nombreMembres: c.nombreMembres,
          toursClotures: c.toursClotures,
          prochainTour: c.prochainTour,
          retards: Number(c.retards),
          membresEnRetard: c.membresEnRetard,
        };
      }),
      total,
      page: f.page,
      limite: f.limite,
    };
  }

  /** Clôture d'abord un tour arrivé à sa date, comme dans l'app. */
  async detail(groupeId: number): Promise<DetailGroupeAdmin> {
    const manager = this.groupeRepo.manager;
    await mettreAJourSiBesoin(manager, groupeId);
    const groupe = await this.groupes.charger(manager, groupeId);
    const adhesions = enCours(groupe);
    const [echeances, soldes] = await Promise.all([
      estDemarre(groupe) ? lireEcheances(manager, groupeId) : null,
      soldesDansGroupe(
        manager,
        groupeId,
        adhesions.map((a) => a.membre.id),
      ),
    ]);
    const membres = adhesions.map((a): MembreGroupeAdmin => {
      const { id, nom, statut } = a.membre;
      return {
        membreId: id,
        nom,
        statut,
        nombreMains: a.nombreMains,
        estCreateur: id === groupe.createur.id,
        ordreAccepte: a.ordreAccepteLe !== null,
        retards: dettesDe(echeances ?? [], id).reduce(
          (total, e) => total + resteAPayer(e),
          0,
        ),
        ...(soldes.get(id) ?? { disponible: 0, retraitEnAttente: 0 }),
      };
    });
    return {
      ...this.groupes.resumer(groupe),
      codePays: groupe.codePays,
      creeLe: groupe.creeLe,
      lanceLe: groupe.lanceLe,
      annuleLe: groupe.annuleLe,
      termineLe: groupe.termineLe,
      retards: membres.reduce((total, m) => total + m.retards, 0),
      membres,
      tours: await this.groupes.lireTours(
        manager,
        groupe,
        adhesions,
        echeances,
      ),
    };
  }

  private async lireChiffres(ids: number[]): Promise<Map<number, Chiffres>> {
    if (ids.length === 0) return new Map();
    const lignes = await this.groupeRepo.manager.query<Chiffres[]>(
      `SELECT g.id,
              (SELECT COALESCE(SUM(a.nombre_mains), 0) FROM adhesions_groupe a
                WHERE a.groupe_id = g.id AND a.quitte_le IS NULL) AS "mainsPrises",
              (SELECT COUNT(*)::int FROM adhesions_groupe a
                WHERE a.groupe_id = g.id AND a.quitte_le IS NULL) AS "nombreMembres",
              (SELECT COUNT(*)::int FROM tours_groupe t
                WHERE t.groupe_id = g.id AND t.statut = $2) AS "toursClotures",
              (SELECT MIN(t.date_echeance)::text FROM tours_groupe t
                WHERE t.groupe_id = g.id AND t.statut = $3) AS "prochainTour",
              COALESCE(r.reste, 0) AS retards,
              COALESCE(r.membres, 0) AS "membresEnRetard"
         FROM groupes g
         LEFT JOIN (SELECT x.groupe_id, SUM(x.reste) AS reste,
                           COUNT(DISTINCT x.membre_id)::int AS membres
                      FROM (${RETARDS_GROUPE}) x GROUP BY x.groupe_id) r
           ON r.groupe_id = g.id
        WHERE g.id = ANY($1)`,
      [ids, StatutTourGroupe.CLOTURE, StatutTourGroupe.OUVERT],
    );
    return new Map(lignes.map((l) => [l.id, l]));
  }
}
