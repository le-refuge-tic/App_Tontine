import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Pays } from './pays.entity';

/** Fournisseurs de paiement connus. Un seul pour l'instant. */
export enum FournisseurPaiement {
  FEDAPAY = 'fedapay',
}

/**
 * Moyen de paiement mobile money d'un pays (ex. MTN Mobile Money au Bénin).
 * `code` est le code du moyen chez le fournisseur (FedaPay : le `mode`, ex.
 * « mtn_open »). `collecte` et `retrait` disent si le moyen sert aux dépôts,
 * aux retraits, ou aux deux.
 */
@Entity({ name: 'moyens_paiement' })
@Unique('UQ_moyen_paiement_pays_fournisseur_code', [
  'codePays',
  'fournisseur',
  'code',
])
export class MoyenPaiement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 2 })
  codePays!: string;

  @ManyToOne(() => Pays, (p) => p.moyensPaiement, { nullable: false })
  @JoinColumn({ name: 'code_pays' })
  pays?: Pays;

  @Column({ type: 'varchar', length: 30 })
  fournisseur!: FournisseurPaiement;

  /** Code du moyen chez le fournisseur (FedaPay : `mode`). */
  @Column({ type: 'varchar', length: 50 })
  code!: string;

  /** Nom affiché au membre (ex. « MTN Mobile Money »). */
  @Column({ type: 'varchar', length: 100 })
  libelle!: string;

  /** Utilisable pour les dépôts. */
  @Column({ type: 'boolean', default: true })
  collecte!: boolean;

  /** Utilisable pour les retraits (payout). */
  @Column({ type: 'boolean', default: false })
  retrait!: boolean;

  @Column({ type: 'boolean', default: true })
  actif!: boolean;

  /** Ordre d'affichage (croissant). */
  @Column({ type: 'int', default: 0 })
  ordre!: number;
}
