import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import { PageResultat } from './dto/admin.dto';
import {
  PeriodeRevenusDto,
  RechercheRevenusDto,
  TypeRevenu,
} from './dto/revenus.dto';

export interface RevenusAdmin {
  total: number;
  parType: Partial<Record<TypeRevenu, number>>;
  /** Du plus ancien au plus récent, mois sans gain compris. `mois` = AAAA-MM. */
  parMois: { mois: string; total: number }[];
}

export interface LigneRevenu {
  id: number;
  type: TypeRevenu;
  montant: number;
  /** Jour local du pays du membre (AAAA-MM-JJ). */
  date: string;
  membre: { id: number; nom: string; codePays: string };
}

/** Ajoute les mois absents (gain nul) entre le premier et le dernier. */
export function completerMois(
  lignes: { mois: string; total: number }[],
): { mois: string; total: number }[] {
  if (lignes.length === 0) return [];
  const totaux = new Map(lignes.map((l) => [l.mois, l.total]));
  const dernier = lignes[lignes.length - 1].mois;
  const resultat: { mois: string; total: number }[] = [];
  let [annee, numero] = lignes[0].mois.split('-').map(Number);
  for (;;) {
    const mois = `${annee}-${String(numero).padStart(2, '0')}`;
    resultat.push({ mois, total: totaux.get(mois) ?? 0 });
    if (mois >= dernier) return resultat;
    numero += 1;
    if (numero > 12) {
      numero = 1;
      annee += 1;
    }
  }
}

/**
 * Ce que l'application gagne : fonds de caisse, pénalités, retenues. Lecture
 * seule de `caisse_application`. Les frais FedaPay n'y figurent pas : ils sont
 * à la charge du membre (décision du 16/12/2026).
 */
@Injectable()
export class RevenusService {
  constructor(
    @InjectRepository(CaisseApplication)
    private readonly caisseRepo: Repository<CaisseApplication>,
  ) {}

  async resume(periode: PeriodeRevenusDto): Promise<RevenusAdmin> {
    const [parType, parMois] = await Promise.all([
      this.requete(periode)
        .select('e.type', 'type')
        .addSelect('SUM(c.montant)', 'total')
        .groupBy('e.type')
        .getRawMany<{ type: TypeRevenu; total: string }>(),
      this.requete(periode)
        .select(`to_char(c.date, 'YYYY-MM')`, 'mois')
        .addSelect('SUM(c.montant)', 'total')
        .groupBy('mois')
        .orderBy('mois', 'ASC')
        .getRawMany<{ mois: string; total: string }>(),
    ]);
    return {
      total: parType.reduce((somme, l) => somme + Number(l.total), 0),
      parType: Object.fromEntries(
        parType.map((l) => [l.type, Number(l.total)]),
      ),
      parMois: completerMois(
        parMois.map((l) => ({ mois: l.mois, total: Number(l.total) })),
      ),
    };
  }

  /** Chaque gain, le plus récent d'abord. */
  async detail(f: RechercheRevenusDto): Promise<PageResultat<LigneRevenu>> {
    const qb = this.requete(f)
      .innerJoin('e.membre', 'm')
      .addSelect(['e.id', 'e.type', 'm.id', 'm.nom', 'm.codePays'])
      .orderBy('c.date', 'DESC')
      .addOrderBy('c.id', 'DESC');
    if (f.type) qb.andWhere('e.type = :type', { type: f.type });
    const [lignes, total] = await qb
      .skip((f.page - 1) * f.limite)
      .take(f.limite)
      .getManyAndCount();
    return {
      elements: lignes.map(
        ({ id, montant, date, ecritureComptable: { type, membre } }) => ({
          id,
          type: type as TypeRevenu,
          montant,
          date,
          membre: { id: membre.id, nom: membre.nom, codePays: membre.codePays },
        }),
      ),
      total,
      page: f.page,
      limite: f.limite,
    };
  }

  private requete({
    du,
    au,
  }: PeriodeRevenusDto): SelectQueryBuilder<CaisseApplication> {
    const qb = this.caisseRepo
      .createQueryBuilder('c')
      .innerJoin('c.ecritureComptable', 'e');
    if (du) qb.andWhere('c.date >= :du', { du });
    if (au) qb.andWhere('c.date <= :au', { au });
    return qb;
  }
}
