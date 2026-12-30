import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Role,
  StatutMembre,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { RETARDS_GROUPE } from '../groupe/lecture-groupes';
import { StatutKyc } from '../kyc/entities/dossier-kyc.entity';
import { Membre } from '../membre/entities/membre.entity';
import { RETRAIT_LENT_MS } from '../transaction/transaction.service';

/** Jours affichés ; la période d'avant, de même durée, sert à comparer. */
export const JOURS_ACTIVITE = 30;

/** Compte bloqué en ce moment (trop d'essais ratés), alias `m`. */
export const COMPTE_BLOQUE = `(m.connexion_bloquee_jusqua > now() OR m.code_retrait_bloque_jusqua > now())`;

export interface ATraiter {
  /** Dossiers d'identité à vérifier. */
  kyc: number;
  /** Retraits en attente depuis plus d'une heure. */
  retraitsLents: { nombre: number; montant: number };
  /** Comptes bloqués après trop d'essais ratés. */
  comptesBloques: number;
  /** Groupes où un tour clôturé n'est pas entièrement payé. */
  groupesEnRetard: { nombre: number; montant: number };
}

export interface TotauxActivite {
  depots: number;
  retraits: number;
  inscriptions: number;
}

export interface Activite {
  /** Du plus ancien au plus récent, jours sans opération compris. */
  jours: (TotauxActivite & { jour: string })[];
  total: TotauxActivite;
  /** Même durée, juste avant. */
  precedent: TotauxActivite;
}

const additionner = (lignes: TotauxActivite[]): TotauxActivite =>
  lignes.reduce(
    (s, l) => ({
      depots: s.depots + l.depots,
      retraits: s.retraits + l.retraits,
      inscriptions: s.inscriptions + l.inscriptions,
    }),
    { depots: 0, retraits: 0, inscriptions: 0 },
  );

/** Page d'accueil du site admin : ce qu'il y a à faire, et l'activité. Lecture seule. */
@Injectable()
export class PilotageService {
  constructor(
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
  ) {}

  /** Une seule requête : lue aussi pour la pastille du menu. */
  async aTraiter(): Promise<ATraiter> {
    const [l] = await this.membreRepo.manager.query<Record<string, string>[]>(
      `SELECT
         (SELECT COUNT(*) FROM dossiers_kyc WHERE statut = $1) AS kyc,
         r.nombre AS retraits, r.montant AS "montantRetraits",
         (SELECT COUNT(*) FROM membres m
           WHERE m.statut <> $5 AND ${COMPTE_BLOQUE}) AS bloques,
         g.nombre AS groupes, g.montant AS "montantGroupes"
       FROM
         (SELECT COUNT(*) AS nombre, COALESCE(SUM(montant), 0) AS montant
            FROM transactions
           WHERE statut = $2 AND type = $3 AND date_operation < $4) r,
         (SELECT COUNT(DISTINCT x.groupe_id) AS nombre, COALESCE(SUM(x.reste), 0) AS montant
            FROM (${RETARDS_GROUPE}) x) g`,
      [
        StatutKyc.EN_ATTENTE,
        StatutTransaction.EN_ATTENTE,
        TypeTransaction.RETRAIT,
        new Date(Date.now() - RETRAIT_LENT_MS),
        StatutMembre.CLOTURE,
      ],
    );
    return {
      kyc: Number(l.kyc),
      retraitsLents: {
        nombre: Number(l.retraits),
        montant: Number(l.montantRetraits),
      },
      comptesBloques: Number(l.bloques),
      groupesEnRetard: {
        nombre: Number(l.groupes),
        montant: Number(l.montantGroupes),
      },
    };
  }

  /**
   * Dépôts et retraits réussis, inscriptions : par jour, au fuseau du pays de
   * chaque membre. Le dernier jour est celui du pays actif le plus à l'est.
   */
  async activite(): Promise<Activite> {
    const lignes = await this.membreRepo.manager.query<
      Record<'jour' | keyof TotauxActivite, string>[]
    >(
      `WITH fin AS (
         SELECT MAX((now() AT TIME ZONE fuseau)::date) AS jour FROM pays WHERE actif
       ), jours AS (
         SELECT generate_series(jour - ($1::int - 1), jour, INTERVAL '1 day')::date AS jour FROM fin
       ), operations AS (
         SELECT (t.date_operation AT TIME ZONE p.fuseau)::date AS jour,
                SUM(t.montant) FILTER (WHERE t.type = $2) AS depots,
                SUM(t.montant) FILTER (WHERE t.type = $3) AS retraits
           FROM transactions t
           JOIN membres m ON m.id = t.membre_id
           JOIN pays p ON p.code = m.code_pays
          WHERE t.statut = $4
            AND t.date_operation > now() - ($1::int + 2) * INTERVAL '1 day'
          GROUP BY 1
       ), inscrits AS (
         SELECT (m.date_inscription AT TIME ZONE p.fuseau)::date AS jour, COUNT(*) AS inscriptions
           FROM membres m JOIN pays p ON p.code = m.code_pays
          WHERE m.role = $5
            AND m.date_inscription > now() - ($1::int + 2) * INTERVAL '1 day'
          GROUP BY 1
       )
       SELECT to_char(j.jour, 'YYYY-MM-DD') AS jour,
              COALESCE(o.depots, 0) AS depots,
              COALESCE(o.retraits, 0) AS retraits,
              COALESCE(i.inscriptions, 0) AS inscriptions
         FROM jours j
         LEFT JOIN operations o ON o.jour = j.jour
         LEFT JOIN inscrits i ON i.jour = j.jour
        ORDER BY j.jour`,
      [
        2 * JOURS_ACTIVITE,
        TypeTransaction.DEPOT,
        TypeTransaction.RETRAIT,
        StatutTransaction.REUSSI,
        Role.MEMBRE,
      ],
    );
    const tous = lignes.map((l) => ({
      jour: l.jour,
      depots: Number(l.depots),
      retraits: Number(l.retraits),
      inscriptions: Number(l.inscriptions),
    }));
    const jours = tous.slice(-JOURS_ACTIVITE);
    return {
      jours,
      total: additionner(jours),
      precedent: additionner(tous.slice(0, -JOURS_ACTIVITE)),
    };
  }
}
