import { StatutEcheanceGroupe } from './entities/echeance-groupe.entity';
import {
  appliquerVersement,
  calculerCommission,
  cloturerTour,
  commissionsDues,
  dettesDe,
  EcheanceCalcul,
  Mouvement,
} from './repartition-groupe';

const { A_PAYER, PAYEE, COMPENSEE } = StatutEcheanceGroupe;

/** Groupe à 10 000 par main ; `ordre[i]` reçoit au tour i + 1. Rien n'est payé. */
function groupe(ordre: number[]): EcheanceCalcul[] {
  return ordre.flatMap((creancierId, t) =>
    ordre.map((debiteurId, m) => ({
      id: t * 100 + m + 1,
      tourId: t + 1,
      numeroTour: t + 1,
      tourCloture: false,
      debiteurId,
      creancierId,
      montant: 10_000,
      montantPaye: 0,
      statut: A_PAYER,
    })),
  );
}

const dues = (e: EcheanceCalcul[], taux = 2.75) =>
  commissionsDues(e, taux, new Map());

function payerTour(
  echeances: EcheanceCalcul[],
  tour: number,
  sauf: number[] = [],
) {
  for (const e of echeances) {
    if (e.tourId !== tour || sauf.includes(e.debiteurId)) continue;
    e.montantPaye = e.montant;
    e.statut = PAYEE;
  }
}

const net = (mouvements: Mouvement[], membreId: number) =>
  mouvements
    .filter((m) => m.membreId === membreId)
    .reduce(
      (s, m) =>
        s +
        m.montant -
        m.commission -
        m.dettes.reduce((d, x) => d + x.montant, 0),
      0,
    );

describe('Répartition de l’argent d’un groupe', () => {
  it('commission : 2,75 %, arrondie au-dessus, sans erreur de virgule', () => {
    expect(calculerCommission(50_000, 2.75)).toBe(1_375);
    expect(calculerCommission(1_001, 2.75)).toBe(28);
    expect(calculerCommission(100_000, 1.1)).toBe(1_100);
    expect(calculerCommission(50_000, 0)).toBe(0);
  });

  it('tout le monde a payé : cagnotte moins la commission', () => {
    const e = groupe([1, 2, 3, 4, 5]);
    const d = dues(e);
    payerTour(e, 1);
    const mouvements = cloturerTour(e, d, 1);
    const commission = mouvements[0].commission;
    expect(commission).toBe(1_375);
    expect(net(mouvements, 1)).toBe(48_625);
  });

  it('commission sur la cagnotte complète, même si 10 000 seulement sont arrivés', () => {
    const e = groupe([1, 2, 3, 4, 5]);
    const d = dues(e);
    payerTour(e, 1, [1, 3, 4, 5]);
    const mouvements = cloturerTour(e, d, 1);
    const commission = mouvements[0].commission;
    expect(commission).toBe(1_375);
    expect(net(mouvements, 1)).toBe(8_625);

    // Les rattrapages arrivent entiers.
    const id = e.find((x) => x.tourId === 1 && x.debiteurId === 3)!.id;
    const retard = appliquerVersement(e, d, 3, [id], 10_000);
    expect(retard.payees).toMatchObject([{ montant: 10_000 }]);
    expect(retard.mouvements).toEqual([
      {
        membreId: 1,
        origine: 'retard',
        numeroTour: 1,
        montant: 10_000,
        commission: 0,
        dettes: [],
      },
    ]);
  });

  it('personne n’a payé : ni cagnotte ni commission', () => {
    const e = groupe([1, 2]);
    const d = dues(e);
    const mouvements = cloturerTour(e, d, 1);
    const commission = mouvements[0].commission;
    expect(commission).toBe(0);
    expect(mouvements).toMatchObject([{ montant: 0, commission: 0 }]);
  });

  it('personne n’avait payé : commission prise sur le premier argent en retard, une fois', () => {
    const e = groupe([1, 2, 3, 4, 5]);
    const d = dues(e);
    cloturerTour(e, d, 1);
    const verser = (membreId: number) =>
      appliquerVersement(
        e,
        d,
        membreId,
        [e.find((x) => x.tourId === 1 && x.debiteurId === membreId)!.id],
        10_000,
      ).mouvements;
    expect(net(verser(4), 1)).toBe(8_625);
    expect(net(verser(2), 1)).toBe(10_000);
    expect(net(verser(3), 1)).toBe(10_000);
    expect(d.get(1)).toBe(0);
  });

  it('commission plus grande que le premier argent reçu : le reste sur le suivant', () => {
    const e = groupe([1, 2, 3]);
    const d = dues(e, 50); // 15 000 dus
    payerTour(e, 1, [1, 3]);
    expect(cloturerTour(e, d, 1)[0].commission).toBe(10_000);
    const id = e.find((x) => x.tourId === 1 && x.debiteurId === 3)!.id;
    expect(net(appliquerVersement(e, d, 3, [id], 10_000).mouvements, 1)).toBe(
      5_000,
    );
  });

  it('part du bénéficiaire non payée : réglée sans argent, jamais une dette', () => {
    const e = groupe([1, 2, 1]);
    const d = dues(e, 0);
    payerTour(e, 1, [1]);
    const mouvements = cloturerTour(e, d, 1);
    expect(net(mouvements, 1)).toBe(10_000);
    expect(
      e
        .filter((x) => x.tourId === 1 && x.debiteurId === 1)
        .map((x) => x.statut),
    ).toEqual([COMPENSEE, COMPENSEE]);
    expect(dettesDe(e, 1)).toEqual([]);
  });

  it('dette déduite de la cagnotte et donnée entière au membre non payé', () => {
    // Koffi (1) reçoit au tour 1 sans Awa (3) ; Awa reçoit au tour 3.
    const e = groupe([1, 2, 3, 4, 5]);
    const d = dues(e);
    payerTour(e, 1, [3]);
    cloturerTour(e, d, 1);
    payerTour(e, 2);
    cloturerTour(e, d, 2);
    payerTour(e, 3);
    const mouvements = cloturerTour(e, d, 3);
    expect(net(mouvements, 3)).toBe(38_625);
    expect(net(mouvements, 1)).toBe(10_000);
    expect(dettesDe(e, 3)).toEqual([]);
  });

  it('dettes en chaîne : l’argent passe de proche en proche, la plus ancienne d’abord', () => {
    const e = groupe([1, 2, 3]);
    const d = dues(e, 0);
    payerTour(e, 1, [2, 3]); // 2 et 3 doivent 10 000 à 1
    cloturerTour(e, d, 1);
    payerTour(e, 2, [1, 3]); // 1 et 3 doivent 10 000 à 2
    cloturerTour(e, d, 2); // 2 rend 10 000 à 1, qui les rend à 2
    expect(dettesDe(e, 1)).toEqual([]);
    expect(dettesDe(e, 2)).toEqual([]);
    expect(dettesDe(e, 3).map((d) => d.numeroTour)).toEqual([1, 2]);

    // 3 reçoit 15 000 (2 lui doit encore 5 000) : 10 000 au tour 1, 5 000 à 2,
    // qui les lui rend aussitôt, et qu'il redonne à 2. Tout est réglé.
    const dernier = e.filter((x) => x.tourId === 3 && x.debiteurId !== 3);
    dernier[0].montantPaye = 10_000;
    dernier[0].statut = PAYEE;
    dernier[1].montantPaye = 5_000;
    const mouvements = cloturerTour(e, d, 3);
    expect(net(mouvements, 3)).toBe(0);
    expect(net(mouvements, 1)).toBe(10_000);
    expect(net(mouvements, 2)).toBe(5_000);
    expect([1, 2, 3].flatMap((id) => dettesDe(e, id))).toEqual([]);
  });

  it('versement en avance : gardé, rien n’est versé avant la clôture', () => {
    const e = groupe([1, 2]);
    const d = dues(e);
    const id = e.find((x) => x.tourId === 2 && x.debiteurId === 1)!.id;
    expect(appliquerVersement(e, d, 1, [id], 10_000)).toEqual({
      payees: [{ echeance: e.find((x) => x.id === id), montant: 10_000 }],
      mouvements: [],
    });
  });

  it('échéance réglée entre-temps : la somme en trop revient au payeur', () => {
    const e = groupe([1, 2]);
    const d = dues(e);
    payerTour(e, 1);
    const id = e.find((x) => x.tourId === 1 && x.debiteurId === 2)!.id;
    const { payees, mouvements } = appliquerVersement(e, d, 2, [id], 10_000);
    expect(payees).toEqual([]);
    expect(mouvements).toMatchObject([
      { membreId: 2, origine: 'trop_percu', montant: 10_000, commission: 0 },
    ]);
  });

  it('hasard : aucun franc créé ni perdu, aucun solde négatif', () => {
    let graine = 7;
    const hasard = (n: number) => {
      graine = (graine * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((graine / 2_147_483_648) * n);
    };
    for (let essai = 0; essai < 200; essai++) {
      const taille = 2 + hasard(6);
      const e = groupe(Array.from({ length: taille }, () => 1 + hasard(4)));
      const d = dues(e);
      const soldes = new Map<number, number>();
      let verse = 0;
      let commissions = 0;
      const compter = (mouvements: Mouvement[]) => {
        for (const m of mouvements) {
          soldes.set(
            m.membreId,
            (soldes.get(m.membreId) ?? 0) + net([m], m.membreId),
          );
          commissions += m.commission;
        }
      };
      for (let tour = 1; tour <= taille; tour++) {
        for (let k = hasard(8); k > 0; k--) {
          const cible = e[hasard(e.length)];
          verse += cible.montant;
          compter(
            appliquerVersement(
              e,
              d,
              cible.debiteurId,
              [cible.id],
              cible.montant,
            ).mouvements,
          );
        }
        compter(cloturerTour(e, d, tour));
      }
      const total = [...soldes.values()].reduce((s, v) => s + v, 0);
      expect(total + commissions).toBe(verse);
      expect(Math.min(0, ...soldes.values())).toBe(0);
      expect(e.every((x) => x.montantPaye <= x.montant)).toBe(true);
    }
  });
});
