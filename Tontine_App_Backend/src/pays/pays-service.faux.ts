import { Pays } from './entities/pays.entity';
import {
  FournisseurPaiement,
  MoyenPaiement,
} from './entities/moyen-paiement.entity';
import { PaysService } from './pays.service';

/**
 * Faux `PaysService` pour les tests unitaires : tous les membres sont au
 * Bénin. Méthodes simples (pas `jest.fn`) pour résister à `jest.resetAllMocks`.
 */

/** Bénin, tel qu'inséré par la migration `PlusieursPays`. */
export const PAYS_TEST: Pays = Object.assign(new Pays(), {
  code: 'BJ',
  nom: 'Bénin',
  indicatif: '229',
  longueurNumero: 10,
  fuseau: 'Africa/Porto-Novo',
  codeDevise: 'XOF',
  symboleDevise: 'FCFA',
  actif: true,
});

/** Moyen de retrait valide du Bénin (id 1). */
export const MOYEN_RETRAIT_TEST: MoyenPaiement = Object.assign(
  new MoyenPaiement(),
  {
    id: 1,
    codePays: 'BJ',
    fournisseur: FournisseurPaiement.FEDAPAY,
    code: 'mtn_open',
    libelle: 'MTN Mobile Money',
    collecte: true,
    retrait: true,
    actif: true,
    ordre: 1,
  },
);

/* eslint-disable @typescript-eslint/require-await */
export const paysServiceFaux: Partial<PaysService> = {
  async duMembre(): Promise<Pays> {
    return PAYS_TEST;
  },
  async fuseauDuMembre(): Promise<string> {
    return PAYS_TEST.fuseau;
  },
  async listerTous(): Promise<Pays[]> {
    return [PAYS_TEST];
  },
  async listerPublics(): Promise<Pays[]> {
    return [PAYS_TEST];
  },
  async trouver(): Promise<Pays> {
    return PAYS_TEST;
  },
  async trouverActif(): Promise<Pays> {
    return PAYS_TEST;
  },
  async moyenDeRetrait(): Promise<MoyenPaiement> {
    return MOYEN_RETRAIT_TEST;
  },
  async moyenDeCollecte(): Promise<MoyenPaiement> {
    return MOYEN_RETRAIT_TEST;
  },
};
/* eslint-enable @typescript-eslint/require-await */

/** Fournisseur Nest prêt à l'emploi : `providers: [..., fournisseurPaysServiceFaux]`. */
export const fournisseurPaysServiceFaux = {
  provide: PaysService,
  useValue: paysServiceFaux,
};
