import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { Cycle } from '../cycle/entities/cycle.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Souscription } from '../souscription/entities/souscription.entity';
import { Pret } from '../pret/entities/pret.entity';
import { Garantie } from '../garantie/entities/garantie.entity';
import { Remboursement } from '../remboursement/entities/remboursement.entity';
import { ParametreSysteme } from '../parametre-systeme/entities/parametre-systeme.entity';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { PARAMETRES_INDISPENSABLES } from '../parametre-systeme/parametres-indispensables';
import { StatutJourCotisation } from '../common/enums';
import { ActionAdmin, TypeActionAdmin } from './entities/action-admin.entity';

/** Code PostgreSQL d'une violation de clé étrangère (lignes encore rattachées). */
const PG_VIOLATION_CLE_ETRANGERE = '23503';

/** Ce que chaque suppression renvoie pour le journal. */
interface ResultatSuppression {
  membreCibleId: number | null;
  /** Copie de ce qui est supprimé (gardée dans le journal). */
  details: Record<string, unknown>;
}

/**
 * Suppressions réservées à l'admin, toutes journalisées dans `actions_admin`
 * (avec une copie de l'élément supprimé), dans la même transaction que la
 * suppression. Le grand livre n'est jamais touché : tout élément auquel une
 * écriture ou un paiement est rattaché est refusé (409 / 422).
 */
@Injectable()
export class SuppressionsAdminService {
  constructor(
    @InjectRepository(ActionAdmin)
    private readonly journalRepo: Repository<ActionAdmin>,
  ) {}

  /** Jour de cotisation : uniquement s'il n'a jamais été payé. */
  supprimerJour(adminId: number, id: number) {
    return this.executer(adminId, 'jour_cotisation', String(id), async (m) => {
      const jour = await m.getRepository(JourCotisation).findOne({
        where: { id },
        relations: { cycle: { souscription: { membre: true } } },
      });
      if (!jour)
        throw new NotFoundException(`Jour de cotisation introuvable : ${id}.`);
      verifierJoursNonPayes([jour]);
      await m.getRepository(JourCotisation).delete(id);
      return {
        membreCibleId: jour.cycle?.souscription?.membre?.id ?? null,
        details: {
          cycleId: jour.cycle?.id ?? null,
          numeroJour: jour.numeroJour,
          datePrevue: jour.datePrevue,
          montantDu: jour.montantDu,
          statut: jour.statut,
        },
      };
    });
  }

  /** Cycle : uniquement si rien n'y a été payé ; ses jours (vides) partent avec lui. */
  supprimerCycle(adminId: number, id: number) {
    return this.executer(adminId, 'cycle', String(id), async (m) => {
      const cycle = await m.getRepository(Cycle).findOne({
        where: { id },
        relations: { souscription: { membre: true } },
      });
      if (!cycle) throw new NotFoundException(`Cycle introuvable : ${id}.`);
      const nbJours = await this.viderCycle(m, cycle.id);
      await m.getRepository(Cycle).delete(id);
      return {
        membreCibleId: cycle.souscription?.membre?.id ?? null,
        details: {
          souscriptionId: cycle.souscription?.id ?? null,
          numero: cycle.numero,
          dateDebut: cycle.dateDebut,
          dateFin: cycle.dateFin,
          statut: cycle.statut,
          joursSupprimes: nbJours,
        },
      };
    });
  }

  /** Souscription : uniquement si aucun de ses cycles n'a reçu de paiement. */
  supprimerSouscription(adminId: number, id: number) {
    return this.executer(adminId, 'souscription', String(id), async (m) => {
      const souscription = await m.getRepository(Souscription).findOne({
        where: { id },
        relations: { membre: true, cycles: true },
      });
      if (!souscription)
        throw new NotFoundException(`Souscription introuvable : ${id}.`);
      let joursSupprimes = 0;
      for (const cycle of souscription.cycles ?? []) {
        joursSupprimes += await this.viderCycle(m, cycle.id);
        await m.getRepository(Cycle).delete(cycle.id);
      }
      await m.getRepository(Souscription).delete(id);
      return {
        membreCibleId: souscription.membre?.id ?? null,
        details: {
          miseBase: souscription.miseBase,
          regularite: souscription.regularite,
          dateDemarrage: souscription.dateDemarrage,
          statut: souscription.statut,
          cyclesSupprimes: (souscription.cycles ?? []).length,
          joursSupprimes,
        },
      };
    });
  }

  /** Prêt : refusé par la base (409) si des garanties, remboursements ou écritures y sont rattachés. */
  supprimerPret(adminId: number, id: number) {
    return this.executer(adminId, 'pret', String(id), async (m) => {
      const pret = await m
        .getRepository(Pret)
        .findOne({ where: { id }, relations: { emprunteur: true } });
      if (!pret) throw new NotFoundException(`Prêt introuvable : ${id}.`);
      await m.getRepository(Pret).delete(id);
      return {
        membreCibleId: pret.emprunteur?.id ?? null,
        details: {
          montantTotal: pret.montantTotal,
          statut: pret.statut,
          dateDemande: pret.dateDemande,
        },
      };
    });
  }

  supprimerGarantie(adminId: number, id: number) {
    return this.executer(adminId, 'garantie', String(id), async (m) => {
      const garantie = await m.getRepository(Garantie).findOne({
        where: { id },
        relations: { pret: true, temoin: true },
      });
      if (!garantie)
        throw new NotFoundException(`Garantie introuvable : ${id}.`);
      await m.getRepository(Garantie).delete(id);
      return {
        membreCibleId: garantie.temoin?.id ?? null,
        details: {
          pretId: garantie.pret?.id ?? null,
          montantGage: garantie.montantGage,
          statut: garantie.statut,
        },
      };
    });
  }

  supprimerRemboursement(adminId: number, id: number) {
    return this.executer(adminId, 'remboursement', String(id), async (m) => {
      const remboursement = await m.getRepository(Remboursement).findOne({
        where: { id },
        relations: { pret: { emprunteur: true } },
      });
      if (!remboursement)
        throw new NotFoundException(`Remboursement introuvable : ${id}.`);
      await m.getRepository(Remboursement).delete(id);
      return {
        membreCibleId: remboursement.pret?.emprunteur?.id ?? null,
        details: {
          pretId: remboursement.pret?.id ?? null,
          montant: remboursement.montant,
          date: remboursement.date,
        },
      };
    });
  }

  /** Paramètre système : refusé pour ceux que le code lit (on peut seulement les modifier). */
  supprimerParametre(adminId: number, cle: string) {
    return this.executer(adminId, 'parametre_systeme', cle, async (m) => {
      if (PARAMETRES_INDISPENSABLES.has(cle)) {
        throw new UnprocessableEntityException(
          `Le paramètre « ${cle} » est indispensable au fonctionnement : modifiez sa valeur au lieu de le supprimer.`,
        );
      }
      const parametre = await m
        .getRepository(ParametreSysteme)
        .findOneBy({ cle });
      if (!parametre)
        throw new NotFoundException(`Paramètre introuvable : ${cle}.`);
      await m.getRepository(ParametreSysteme).delete(cle);
      return {
        membreCibleId: null,
        details: {
          valeur: parametre.valeur,
          description: parametre.description,
        },
      };
    });
  }

  // ── Outils internes ──────────────────────────────────────────────────────

  /**
   * Supprime les jours d'un cycle après avoir vérifié que rien n'y a été payé
   * (ni jour payé, ni écriture rattachée au cycle). Renvoie le nombre de jours.
   */
  private async viderCycle(m: EntityManager, cycleId: number): Promise<number> {
    const ecritures = await m
      .getRepository(EcritureComptable)
      .createQueryBuilder('e')
      .where('e.cycle_id = :cycleId', { cycleId })
      .getCount();
    if (ecritures > 0) {
      throw new ConflictException(
        `Suppression impossible : le cycle ${cycleId} a des écritures au grand livre (cotisations reçues).`,
      );
    }
    const jours = await m
      .getRepository(JourCotisation)
      .createQueryBuilder('j')
      .where('j.cycle_id = :cycleId', { cycleId })
      .getMany();
    verifierJoursNonPayes(jours);
    if (jours.length > 0) {
      await m
        .getRepository(JourCotisation)
        .createQueryBuilder()
        .delete()
        .where('cycle_id = :cycleId', { cycleId })
        .execute();
    }
    return jours.length;
  }

  /** Transaction + journal + traduction des refus de la base en 409. */
  private async executer(
    adminId: number,
    entite: string,
    entiteId: string,
    travail: (m: EntityManager) => Promise<ResultatSuppression>,
  ): Promise<{ message: string }> {
    try {
      await this.journalRepo.manager.transaction(async (m) => {
        const { membreCibleId, details } = await travail(m);
        const journal = m.getRepository(ActionAdmin);
        await journal.save(
          journal.create({
            admin: { id: adminId },
            membreCible: membreCibleId === null ? null : { id: membreCibleId },
            action: TypeActionAdmin.SUPPRIMER,
            entite,
            entiteId,
            details,
          }),
        );
      });
    } catch (err: unknown) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string } | undefined)?.code ===
          PG_VIOLATION_CLE_ETRANGERE
      ) {
        throw new ConflictException(
          'Suppression impossible : d’autres éléments y sont encore rattachés (garanties, remboursements, écritures…).',
        );
      }
      throw err;
    }
    return { message: 'Supprimé (action journalisée).' };
  }
}

/** Refuse si un jour a reçu un paiement (payé, rattrapé, ou montant partiel). */
function verifierJoursNonPayes(jours: JourCotisation[]): void {
  const paye = jours.find(
    (j) =>
      j.statut === StatutJourCotisation.PAYE ||
      j.statut === StatutJourCotisation.RATTRAPE ||
      (j.montantPaye ?? 0) > 0,
  );
  if (paye) {
    throw new UnprocessableEntityException(
      `Suppression impossible : le jour ${paye.numeroJour} a déjà reçu un paiement.`,
    );
  }
}
