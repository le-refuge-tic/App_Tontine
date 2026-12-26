import { StatutEcheanceGroupe } from './entities/echeance-groupe.entity';

/**
 * Répartition de l'argent d'une tontine de groupe (décisions du 24-25/12/2026).
 * Calculs purs, sans base de données : les fonctions modifient les échéances
 * reçues et renvoient les mouvements d'argent à écrire.
 *
 * - La cagnotte = l'argent réellement reçu pour le tour.
 * - Commission = taux × cagnotte COMPLÈTE, une seule fois par tour : à la
 *   clôture, ou sur le premier argent reçu ensuite si rien n'était arrivé. Le
 *   reste de l'argent en retard n'est pas soumis à commission.
 * - Toute somme qui arrive à un membre en retard paie d'abord ses dettes, la
 *   plus ancienne en premier ; elle va aux membres qu'il n'a pas payés.
 */

/** Versement d'une main pour un tour. */
export interface EcheanceCalcul {
  id: number;
  tourId: number;
  numeroTour: number;
  tourCloture: boolean;
  /** Membre qui doit payer. */
  debiteurId: number;
  /** Membre qui reçoit la cagnotte de ce tour. */
  creancierId: number;
  montant: number;
  montantPaye: number;
  statut: StatutEcheanceGroupe;
}

export interface DettePayee {
  numeroTour: number;
  creancierId: number;
  montant: number;
}

/** Argent qui arrive dans le solde de groupe d'un membre. */
export interface Mouvement {
  membreId: number;
  /**
   * `cagnotte` : à la clôture du tour ; `retard` : reçu après la clôture ;
   * `trop_percu` : versement pour une échéance déjà réglée, rendu au payeur.
   */
  origine: 'cagnotte' | 'retard' | 'trop_percu';
  /** Tour concerné ; null pour un trop-perçu. */
  numeroTour: number | null;
  /** Somme reçue, avant commission et dettes. */
  montant: number;
  commission: number;
  dettes: DettePayee[];
}

/** Ce qu'il reste à payer (0 si l'échéance est réglée). */
export function resteAPayer(e: EcheanceCalcul): number {
  return e.statut === StatutEcheanceGroupe.A_PAYER
    ? e.montant - e.montantPaye
    : 0;
}

/**
 * Vrai si ce versement est attendu. La part d'un membre dans son propre tour ne
 * l'est jamais : elle lui reviendrait, elle est réglée sans argent.
 */
export function estAttendue(e: EcheanceCalcul): boolean {
  return resteAPayer(e) > 0 && e.debiteurId !== e.creancierId;
}

/**
 * Ce que le créateur peut payer à la place d'un membre : ses retards et le
 * prochain tour, pas les suivants.
 */
export function payablesPourAutrui<T extends EcheanceCalcul>(
  echeances: readonly T[],
  debiteurId: number,
): T[] {
  const prochain = echeances.find((e) => !e.tourCloture)?.numeroTour;
  return echeances.filter(
    (e) =>
      e.debiteurId === debiteurId &&
      estAttendue(e) &&
      (e.tourCloture || e.numeroTour === prochain),
  );
}

/**
 * Commission d'un tour, arrondie à l'entier supérieur (comme les autres
 * retenues). Calcul en centièmes de pourcent : pas d'erreur de virgule.
 */
export function calculerCommission(
  cagnotteComplete: number,
  tauxPourcent: number,
): number {
  return Math.ceil((cagnotteComplete * Math.round(tauxPourcent * 100)) / 10000);
}

/** Dettes d'un membre (tours clôturés, non réglés), la plus ancienne d'abord. */
export function dettesDe(
  echeances: readonly EcheanceCalcul[],
  membreId: number,
): EcheanceCalcul[] {
  return echeances
    .filter(
      (e) => e.debiteurId === membreId && e.tourCloture && resteAPayer(e) > 0,
    )
    .sort((a, b) => a.numeroTour - b.numeroTour || a.id - b.id);
}

function payer(e: EcheanceCalcul, montant: number): void {
  e.montantPaye += montant;
  if (e.montantPaye >= e.montant) e.statut = StatutEcheanceGroupe.PAYEE;
}

/** Part d'un versement qui a servi à payer une échéance. */
export interface PartPayee {
  echeance: EcheanceCalcul;
  montant: number;
}

/** Argent qui arrive, avant commission et dettes. */
type Credit = Pick<
  Mouvement,
  'membreId' | 'origine' | 'numeroTour' | 'montant'
>;

/** Commission qu'il reste à prendre pour chaque tour (clé : numéro du tour). */
export type CommissionsDues = Map<number, number>;

/** `prises` : commission déjà prise par tour. */
export function commissionsDues(
  echeances: readonly EcheanceCalcul[],
  tauxPourcent: number,
  prises: ReadonlyMap<number, number>,
): CommissionsDues {
  const cagnottes = new Map<number, number>();
  for (const e of echeances) {
    cagnottes.set(e.numeroTour, (cagnottes.get(e.numeroTour) ?? 0) + e.montant);
  }
  return new Map(
    [...cagnottes].map(([numero, complete]) => [
      numero,
      Math.max(
        0,
        calculerCommission(complete, tauxPourcent) - (prises.get(numero) ?? 0),
      ),
    ]),
  );
}

/**
 * Donne une somme à un membre, après la commission encore due pour le tour et
 * le paiement de ses dettes. Celui qui est remboursé peut lui-même avoir des
 * dettes : on continue de proche en proche. S'arrête toujours, car chaque étape
 * diminue le total des dettes.
 */
function crediter(
  echeances: EcheanceCalcul[],
  dues: CommissionsDues,
  premiers: Credit[],
): Mouvement[] {
  const aTraiter = [...premiers];
  const mouvements: Mouvement[] = [];
  for (let c = aTraiter.shift(); c; c = aTraiter.shift()) {
    let commission = 0;
    if (c.numeroTour !== null) {
      const due = dues.get(c.numeroTour) ?? 0;
      commission = Math.min(due, c.montant);
      dues.set(c.numeroTour, due - commission);
    }
    const mouvement: Mouvement = { ...c, commission, dettes: [] };
    let disponible = c.montant - commission;
    for (const dette of dettesDe(echeances, c.membreId)) {
      if (disponible === 0) break;
      const montant = Math.min(disponible, resteAPayer(dette));
      payer(dette, montant);
      disponible -= montant;
      mouvement.dettes.push({
        numeroTour: dette.numeroTour,
        creancierId: dette.creancierId,
        montant,
      });
      aTraiter.push({
        membreId: dette.creancierId,
        origine: 'retard',
        numeroTour: dette.numeroTour,
        montant,
      });
    }
    mouvements.push(mouvement);
  }
  return mouvements;
}

/**
 * Clôture un tour : la cagnotte reçue va au bénéficiaire. S'il n'a pas payé sa
 * propre part, il se la devrait à lui-même : elle est réglée sans mouvement
 * d'argent (`compensee`).
 */
export function cloturerTour(
  echeances: EcheanceCalcul[],
  dues: CommissionsDues,
  tourId: number,
): Mouvement[] {
  const duTour = echeances.filter((e) => e.tourId === tourId);
  const { creancierId, numeroTour } = duTour[0];
  for (const e of duTour) {
    e.tourCloture = true;
    if (e.debiteurId === creancierId && resteAPayer(e) > 0) {
      e.statut = StatutEcheanceGroupe.COMPENSEE;
    }
  }
  return crediter(echeances, dues, [
    {
      membreId: creancierId,
      origine: 'cagnotte',
      numeroTour,
      montant: duTour.reduce((s, e) => s + e.montantPaye, 0),
    },
  ]);
}

/**
 * Applique un versement reçu aux échéances visées, dans l'ordre des tours.
 * Tour ouvert : l'argent attend la clôture. Tour clôturé : il va tout de suite
 * au bénéficiaire. Échéance déjà réglée entre-temps : le reste est rendu.
 */
export function appliquerVersement(
  echeances: EcheanceCalcul[],
  dues: CommissionsDues,
  payeurId: number,
  echeanceIds: readonly number[],
  montant: number,
): { payees: PartPayee[]; mouvements: Mouvement[] } {
  const visees = echeances
    .filter((e) => echeanceIds.includes(e.id))
    .sort((a, b) => a.numeroTour - b.numeroTour || a.id - b.id);
  const credits: Credit[] = [];
  const payees: PartPayee[] = [];
  let reste = montant;
  for (const e of visees) {
    const part = Math.min(reste, resteAPayer(e));
    if (part === 0) continue;
    payer(e, part);
    payees.push({ echeance: e, montant: part });
    reste -= part;
    if (!e.tourCloture) continue;
    const memeTour = credits.find((c) => c.numeroTour === e.numeroTour);
    if (memeTour) memeTour.montant += part;
    else {
      credits.push({
        membreId: e.creancierId,
        origine: 'retard',
        numeroTour: e.numeroTour,
        montant: part,
      });
    }
  }
  if (reste > 0) {
    credits.push({
      membreId: payeurId,
      origine: 'trop_percu',
      numeroTour: null,
      montant: reste,
    });
  }
  return {
    payees,
    mouvements: crediter(echeances, dues, credits),
  };
}
