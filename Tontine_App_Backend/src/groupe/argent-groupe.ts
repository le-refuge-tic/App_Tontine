import { Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import {
  SensEcriture,
  SourceCaisse,
  StatutTransaction,
  TypeEcriture,
  TypeNotification,
  TypeTransaction,
} from '../common/enums';
import { ajouterJours, dateLocaleISO } from '../common/utils/dates.util';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { Membre } from '../membre/entities/membre.entity';
import { Notification } from '../notification/entities/notification.entity';
import { recalculerPortefeuille } from '../portefeuille/recalculer-portefeuille';
import { Transaction } from '../transaction/entities/transaction.entity';
import { EcheanceGroupe } from './entities/echeance-groupe.entity';
import { Groupe, StatutGroupe } from './entities/groupe.entity';
import { StatutTourGroupe, TourGroupe } from './entities/tour-groupe.entity';
import {
  appliquerVersement,
  cloturerTour,
  CommissionsDues,
  commissionsDues,
  dettesDe,
  EcheanceCalcul,
  estAttendue,
  Mouvement,
  PartPayee,
  resteAPayer,
} from './repartition-groupe';

/**
 * Argent des tontines de groupe : seul endroit où il change de mains.
 *
 * Verrous, toujours dans cet ordre : transaction → ligne `groupes` →
 * portefeuilles des membres (identifiant croissant). Un autre ordre pourrait
 * bloquer deux opérations l'une contre l'autre.
 */

/** Rappel envoyé ce nombre de jours avant la date d'un tour. */
export const DELAI_RAPPEL_GROUPE_JOURS = 2;

const logger = new Logger('ArgentGroupe');

/** Échéance enrichie de ce qu'il faut pour l'afficher et la clôturer. */
export interface EcheanceLue extends EcheanceCalcul {
  dateEcheance: string;
  /** Commission déjà prise pour ce tour. */
  commissionTour: number;
  /** Membre qui a payé à la place du débiteur. */
  payeParId: number | null;
}

type ANotifier = { membreId: number; type: TypeNotification; message: string };

/** Verrouille le groupe, puis les portefeuilles indiqués (tous par défaut). */
export async function verrouillerGroupe(
  manager: EntityManager,
  groupeId: number,
  membreId?: number,
): Promise<Groupe> {
  await manager.query('SELECT id FROM groupes WHERE id = $1 FOR UPDATE', [
    groupeId,
  ]);
  await manager.query(
    `SELECT p.id FROM portefeuilles p
      WHERE p.membre_id IN (SELECT a.membre_id FROM adhesions_groupe a
                             WHERE a.groupe_id = $1 AND a.quitte_le IS NULL)
        AND ($2::int IS NULL OR p.membre_id = $2)
      ORDER BY p.membre_id
        FOR UPDATE`,
    [groupeId, membreId ?? null],
  );
  return manager.getRepository(Groupe).findOneOrFail({
    where: { id: groupeId },
    relations: { pays: true, createur: true },
  });
}

/** Toutes les échéances d'un groupe lancé, par tour. */
export async function lireEcheances(
  manager: EntityManager,
  groupeId: number,
): Promise<EcheanceLue[]> {
  const lignes = await manager.query<
    (Omit<EcheanceLue, 'tourCloture'> & { statutTour: StatutTourGroupe })[]
  >(
    `SELECT e.id, t.id AS "tourId", t.numero AS "numeroTour",
            t.statut AS "statutTour", t.date_echeance::text AS "dateEcheance",
            a.membre_id AS "debiteurId", ab.membre_id AS "creancierId",
            e.montant, e.montant_paye AS "montantPaye", e.statut,
            t.commission AS "commissionTour", e.paye_par_id AS "payeParId"
       FROM echeances_groupe e
       JOIN tours_groupe t ON t.id = e.tour_id
       JOIN mains_groupe m ON m.id = e.main_id
       JOIN adhesions_groupe a ON a.id = m.adhesion_id
       JOIN mains_groupe mb ON mb.id = t.beneficiaire_id
       JOIN adhesions_groupe ab ON ab.id = mb.adhesion_id
      WHERE t.groupe_id = $1
      ORDER BY t.numero, e.id`,
    [groupeId],
  );
  return lignes.map(({ statutTour, ...e }) => ({
    ...e,
    tourCloture: statutTour === StatutTourGroupe.CLOTURE,
  }));
}

/** Argent du membre dans ce groupe, retraits en attente déduits. */
export async function soldeDansGroupe(
  manager: EntityManager,
  groupeId: number,
  membreId: number,
): Promise<{ disponible: number; retraitEnAttente: number }> {
  const [ligne] = await manager.query<{ solde: string; attente: string }[]>(
    `SELECT
       (SELECT COALESCE(SUM(CASE
                 WHEN e.type IN ('cagnotte_groupe', 'trop_percu_groupe') THEN e.montant
                 WHEN e.type IN ('commission_groupe', 'dette_groupe', 'retrait_groupe') THEN -e.montant
                 ELSE 0 END), 0)
          FROM ecritures_comptables e
         WHERE e.groupe_id = $1 AND e.membre_id = $2) AS solde,
       (SELECT COALESCE(SUM(t.montant), 0) FROM transactions t
         WHERE t.groupe_id = $1 AND t.membre_id = $2
           AND t.type = $3 AND t.statut = $4) AS attente`,
    [groupeId, membreId, TypeTransaction.RETRAIT, StatutTransaction.EN_ATTENTE],
  );
  const retraitEnAttente = Number(ligne.attente);
  return {
    disponible: Math.max(0, Number(ligne.solde) - retraitEnAttente),
    retraitEnAttente,
  };
}

// ───────────── Paiements confirmés par FedaPay ─────────────

/** Crédite un versement. `montant` : sans les frais, à la charge du membre. */
export async function confirmerVersementGroupe(
  manager: EntityManager,
  transaction: Transaction,
  montant: number,
): Promise<void> {
  const groupe = await verrouillerGroupe(manager, transaction.groupe!.id);
  const echeances = await lireEcheances(manager, groupe.id);
  const dues = commissionsARetirer(groupe, echeances);
  const avant = copier(echeances);
  const payeurId = transaction.membre.id;
  const { payees, mouvements } = appliquerVersement(
    echeances,
    dues,
    payeurId,
    transaction.echeancesCibles ?? [],
    montant,
  );
  const applique = payees.reduce((s, p) => s + p.montant, 0);
  // Le créateur paie pour un seul autre membre à la fois (service).
  const aide = payees.find((p) => p.echeance.debiteurId !== payeurId);
  if (applique > 0) {
    const pour = aide
      ? ` pour ${await nomDuMembre(manager, aide.echeance.debiteurId)}`
      : '';
    await EcritureComptable.enregistrer(manager, {
      type: TypeEcriture.COTISATION_GROUPE,
      montant: applique,
      sens: SensEcriture.DEBIT,
      description: `Versement au groupe « ${groupe.nom} »${pour}`,
      membre: { id: payeurId },
      transaction: { id: transaction.id },
      groupe: { id: groupe.id },
    });
  }
  await enregistrer(
    manager,
    groupe,
    avant,
    echeances,
    mouvements,
    transaction.id,
  );
  if (aide) {
    await noterPaiementPourAutrui(
      manager,
      groupe,
      transaction.membre,
      payees,
      applique,
    );
  }
  await cloturerToursArrives(manager, groupe, echeances, dues);
}

async function nomDuMembre(
  manager: EntityManager,
  id: number,
): Promise<string> {
  return (await manager.getRepository(Membre).findOneByOrFail({ id })).nom;
}

/** Garde le nom de celui qui a payé, et prévient le membre aidé. */
async function noterPaiementPourAutrui(
  manager: EntityManager,
  groupe: Groupe,
  payeur: Membre,
  payees: PartPayee[],
  montant: number,
): Promise<void> {
  await manager.getRepository(EcheanceGroupe).update(
    payees.map((p) => p.echeance.id),
    { payePar: { id: payeur.id } },
  );
  const tours = [...new Set(payees.map((p) => p.echeance.numeroTour))];
  await notifier(manager, groupe.id, [
    {
      membreId: payees[0].echeance.debiteurId,
      type: TypeNotification.DEPOT_CONFIRME,
      message: `Groupe « ${groupe.nom} » : ${payeur.nom} a payé ${montant} ${groupe.pays.symboleDevise} à ta place (tour ${tours.join(', ')}).`,
    },
  ]);
}

export async function confirmerRetraitGroupe(
  manager: EntityManager,
  transaction: Transaction,
): Promise<void> {
  const membreId = transaction.membre.id;
  const groupe = await verrouillerGroupe(
    manager,
    transaction.groupe!.id,
    membreId,
  );
  await EcritureComptable.enregistrer(manager, {
    type: TypeEcriture.RETRAIT_GROUPE,
    montant: transaction.montant,
    sens: SensEcriture.DEBIT,
    description: `Retrait du groupe « ${groupe.nom} »`,
    membre: { id: membreId },
    transaction: { id: transaction.id },
    groupe: { id: groupe.id },
  });
  await recalculerPortefeuille(membreId, manager);
  await notifier(manager, groupe.id, [
    {
      membreId,
      type: TypeNotification.RETRAIT_EFFECTUE,
      message: `Groupe « ${groupe.nom} » : ton retrait de ${transaction.montant} ${groupe.pays.symboleDevise} a été effectué.`,
    },
  ]);
}

// ───────────── Clôture des tours et rappels ─────────────

/**
 * Vrai si un tour est à clôturer. Lecture simple, sans verrou : évite de
 * bloquer le groupe à chaque ouverture de l'écran.
 */
async function aUnTourACloturer(
  manager: EntityManager,
  groupeId: number,
): Promise<boolean> {
  const groupe = await manager.getRepository(Groupe).findOne({
    where: { id: groupeId, statut: StatutGroupe.LANCE },
    relations: { pays: true },
  });
  if (!groupe) return false;
  return (
    prochainTourACloturer(
      await lireEcheances(manager, groupeId),
      dateLocaleISO(groupe.pays.fuseau),
    ) !== null
  );
}

/**
 * Premier tour ouvert, s'il est passé, ou prévu aujourd'hui et tout payé (sans
 * attendre la part du bénéficiaire).
 */
function prochainTourACloturer(
  echeances: EcheanceLue[],
  aujourdhui: string,
): EcheanceLue | null {
  const premiere = echeances.find((e) => !e.tourCloture);
  if (!premiere || premiere.dateEcheance > aujourdhui) return null;
  if (premiere.dateEcheance < aujourdhui) return premiere;
  const toutPaye = echeances.every(
    (e) => e.tourId !== premiere.tourId || !estAttendue(e),
  );
  return toutPaye ? premiere : null;
}

/** À l'ouverture d'un groupe : rattrape une clôture (serveur endormi). */
export async function mettreAJourSiBesoin(
  manager: EntityManager,
  groupeId: number,
): Promise<void> {
  if (!(await aUnTourACloturer(manager, groupeId))) return;
  await manager.transaction((m) => mettreAJourGroupe(m, groupeId));
}

/** Clôture les tours arrivés et envoie les rappels. Rejouable sans danger. */
export async function mettreAJourGroupe(
  manager: EntityManager,
  groupeId: number,
): Promise<void> {
  const groupe = await verrouillerGroupe(manager, groupeId);
  if (groupe.statut !== StatutGroupe.LANCE) return;
  const echeances = await lireEcheances(manager, groupeId);
  const dues = commissionsARetirer(groupe, echeances);
  await cloturerToursArrives(manager, groupe, echeances, dues);
  await envoyerRappels(manager, groupe, echeances);
}

async function cloturerToursArrives(
  manager: EntityManager,
  groupe: Groupe,
  echeances: EcheanceLue[],
  dues: CommissionsDues,
): Promise<void> {
  if (groupe.statut !== StatutGroupe.LANCE) return;
  const aujourdhui = dateLocaleISO(groupe.pays.fuseau);
  for (
    let tour = prochainTourACloturer(echeances, aujourdhui);
    tour;
    tour = prochainTourACloturer(echeances, aujourdhui)
  ) {
    const { tourId, numeroTour } = tour;
    const avant = copier(echeances);
    const mouvements = cloturerTour(echeances, dues, tourId);
    await manager.getRepository(TourGroupe).update(tourId, {
      statut: StatutTourGroupe.CLOTURE,
      clotureLe: new Date(),
    });
    await enregistrer(manager, groupe, avant, echeances, mouvements, null);
    await notifierRetards(manager, groupe, echeances, tourId, numeroTour);
  }
  if (echeances.every((e) => e.tourCloture)) {
    await manager.getRepository(Groupe).update(groupe.id, {
      statut: StatutGroupe.TERMINE,
      termineLe: new Date(),
    });
    groupe.statut = StatutGroupe.TERMINE;
  }
}

async function notifierRetards(
  manager: EntityManager,
  groupe: Groupe,
  echeances: EcheanceLue[],
  tourId: number,
  numeroTour: number,
): Promise<void> {
  const restes = sommeParMembre(echeances.filter((e) => e.tourId === tourId));
  await notifier(
    manager,
    groupe.id,
    [...restes].map(([membreId, reste]) => ({
      membreId,
      type: TypeNotification.RAPPEL_PAIEMENT,
      message: `Groupe « ${groupe.nom} » : tu es en retard pour le tour ${numeroTour}. Il te reste ${reste} ${groupe.pays.symboleDevise} à payer.`,
    })),
  );
}

async function envoyerRappels(
  manager: EntityManager,
  groupe: Groupe,
  echeances: EcheanceLue[],
): Promise<void> {
  if (groupe.statut !== StatutGroupe.LANCE) return;
  const aujourdhui = dateLocaleISO(groupe.pays.fuseau);
  const limite = ajouterJours(aujourdhui, DELAI_RAPPEL_GROUPE_JOURS);
  const repo = manager.getRepository(TourGroupe);
  const tours = await repo.find({
    where: { groupe: { id: groupe.id }, statut: StatutTourGroupe.OUVERT },
    order: { numero: 'ASC' },
  });
  for (const tour of tours) {
    if (tour.rappelEnvoyeLe || tour.dateEcheance > limite) continue;
    const restes = sommeParMembre(
      echeances.filter((e) => e.tourId === tour.id),
    );
    const [annee, mois, jour] = tour.dateEcheance.split('-');
    await notifier(
      manager,
      groupe.id,
      [...restes].map(([membreId, reste]) => ({
        membreId,
        type: TypeNotification.RAPPEL_PAIEMENT,
        message: `Groupe « ${groupe.nom} » : ${reste} ${groupe.pays.symboleDevise} à payer pour le tour ${tour.numero}, au plus tard le ${jour}/${mois}/${annee}.`,
      })),
    );
    await repo.update(tour.id, { rappelEnvoyeLe: new Date() });
  }
}

// ───────────── Écriture en base ─────────────

/**
 * Écrit le résultat d'un calcul : échéances changées, grand livre, caisse,
 * portefeuilles touchés et notifications.
 */
async function enregistrer(
  manager: EntityManager,
  groupe: Groupe,
  avant: Map<number, EcheanceCalcul>,
  echeances: EcheanceLue[],
  mouvements: Mouvement[],
  transactionId: number | null,
): Promise<void> {
  for (const e of echeances) {
    const ancien = avant.get(e.id)!;
    if (ancien.montantPaye === e.montantPaye && ancien.statut === e.statut) {
      continue;
    }
    await manager
      .getRepository(EcheanceGroupe)
      .update(e.id, { montantPaye: e.montantPaye, statut: e.statut });
  }

  const ecrire = (
    membreId: number,
    type: TypeEcriture,
    sens: SensEcriture,
    montant: number,
    description: string,
  ) =>
    EcritureComptable.enregistrer(manager, {
      type,
      montant,
      sens,
      description: `${description} · ${groupe.nom}`,
      membre: { id: membreId },
      transaction: transactionId === null ? null : { id: transactionId },
      groupe: { id: groupe.id },
    });

  for (const m of mouvements) {
    if (m.commission === 0) continue;
    await manager
      .getRepository(TourGroupe)
      .increment(
        { groupe: { id: groupe.id }, numero: m.numeroTour! },
        'commission',
        m.commission,
      );
  }
  for (const m of mouvements) {
    if (m.montant === 0) continue;
    await ecrire(
      m.membreId,
      m.origine === 'trop_percu'
        ? TypeEcriture.TROP_PERCU_GROUPE
        : TypeEcriture.CAGNOTTE_GROUPE,
      SensEcriture.CREDIT,
      m.montant,
      DESCRIPTIONS[m.origine](m.numeroTour),
    );
    if (m.commission > 0) {
      const ecriture = await ecrire(
        m.membreId,
        TypeEcriture.COMMISSION_GROUPE,
        SensEcriture.DEBIT,
        m.commission,
        `Commission du tour ${m.numeroTour}`,
      );
      const caisse = manager.getRepository(CaisseApplication);
      await caisse.save(
        caisse.create({
          source: SourceCaisse.COMMISSION_GROUPE,
          montant: m.commission,
          date: dateLocaleISO(groupe.pays.fuseau),
          ecritureComptable: ecriture,
        }),
      );
    }
    for (const d of m.dettes) {
      await ecrire(
        m.membreId,
        TypeEcriture.DETTE_GROUPE,
        SensEcriture.DEBIT,
        d.montant,
        `Retard du tour ${d.numeroTour} déduit`,
      );
    }
  }
  for (const membreId of new Set(mouvements.map((m) => m.membreId))) {
    await recalculerPortefeuille(membreId, manager);
  }
  await notifier(
    manager,
    groupe.id,
    mouvements.map((m) => ({
      membreId: m.membreId,
      type:
        m.montant > 0
          ? TypeNotification.DEPOT_CONFIRME
          : TypeNotification.RAPPEL_PAIEMENT,
      message: `Groupe « ${groupe.nom} » : ${decrireMouvement(m, groupe.pays.symboleDevise)}`,
    })),
  );
}

const DESCRIPTIONS: Record<
  Mouvement['origine'],
  (numeroTour: number | null) => string
> = {
  cagnotte: (n) => `Cagnotte du tour ${n}`,
  retard: (n) => `Retard reçu pour le tour ${n}`,
  trop_percu: () => 'Versement en trop rendu',
};

function decrireMouvement(m: Mouvement, symbole: string): string {
  if (m.montant === 0) {
    return `c’est ton tour (${m.numeroTour}), mais personne n’a encore payé. Tu recevras l’argent dès qu’il arrivera.`;
  }
  const net = m.montant - m.commission;
  const commission =
    m.commission > 0
      ? `, commission de ${m.commission} ${symbole} déduite`
      : '';
  const debut = {
    cagnotte: `tu as reçu ${net} ${symbole} pour ton tour ${m.numeroTour}${commission}.`,
    retard: `${net} ${symbole} reçus en retard pour ton tour ${m.numeroTour}${commission}.`,
    trop_percu: `${net} ${symbole} versés en trop te sont rendus.`,
  }[m.origine];
  const dettes = m.dettes.reduce((s, d) => s + d.montant, 0);
  return dettes > 0
    ? `${debut} ${dettes} ${symbole} ont servi à payer tes retards.`
    : debut;
}

/** Dans un point de sauvegarde : un échec ici n'annule jamais l'argent. */
async function notifier(
  manager: EntityManager,
  groupeId: number,
  notifications: ANotifier[],
): Promise<void> {
  if (notifications.length === 0) return;
  try {
    await manager.transaction((m) =>
      m.getRepository(Notification).insert(
        notifications.map(({ membreId, type, message }) => ({
          membre: { id: membreId },
          type,
          message,
          groupeId,
        })),
      ),
    );
  } catch (err: unknown) {
    logger.warn(`Notifications de groupe impossibles : ${String(err)}`);
  }
}

// ───────────── Outils ─────────────

function commissionsARetirer(
  groupe: Groupe,
  echeances: EcheanceLue[],
): CommissionsDues {
  return commissionsDues(
    echeances,
    groupe.tauxCommission,
    new Map(echeances.map((e) => [e.numeroTour, e.commissionTour])),
  );
}

function copier(echeances: EcheanceCalcul[]): Map<number, EcheanceCalcul> {
  return new Map(echeances.map((e) => [e.id, { ...e }]));
}

/** Reste attendu de chaque membre (membres à jour exclus). */
export function sommeParMembre(
  echeances: EcheanceCalcul[],
): Map<number, number> {
  const restes = new Map<number, number>();
  for (const e of echeances) {
    if (estAttendue(e)) {
      restes.set(
        e.debiteurId,
        (restes.get(e.debiteurId) ?? 0) + resteAPayer(e),
      );
    }
  }
  return restes;
}

/**
 * Vrai si le membre doit encore de l'argent, ou en attend encore, sur un tour
 * clôturé : son compte ne peut pas être clôturé.
 */
export async function aDesRetardsDeGroupe(
  manager: EntityManager,
  membreId: number,
): Promise<boolean> {
  const adhesions = await manager.query<{ groupe_id: number }[]>(
    `SELECT groupe_id FROM adhesions_groupe WHERE membre_id = $1 AND quitte_le IS NULL`,
    [membreId],
  );
  for (const { groupe_id } of adhesions) {
    const echeances = await lireEcheances(manager, groupe_id);
    const attendu = echeances.some(
      (e) => e.creancierId === membreId && e.tourCloture && resteAPayer(e) > 0,
    );
    if (attendu || dettesDe(echeances, membreId).length > 0) return true;
  }
  return false;
}
