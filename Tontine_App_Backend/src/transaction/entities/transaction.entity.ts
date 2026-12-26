import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { StatutTransaction, TypeTransaction } from '../../common/enums';
import { Membre } from '../../membre/entities/membre.entity';
import { EcritureComptable } from '../../ecriture-comptable/entities/ecriture-comptable.entity';
import { RetraitEpargne } from '../../retrait-epargne/entities/retrait-epargne.entity';
import { Epargne } from '../../epargne/entities/epargne.entity';
import { MoyenPaiement } from '../../pays/entities/moyen-paiement.entity';
import { Cycle } from '../../cycle/entities/cycle.entity';
import { Groupe } from '../../groupe/entities/groupe.entity';

/**
 * Transaction Mobile Money (dépôt / retrait). Création publique interdite :
 * elle se fait uniquement par les services métier internes.
 */
@Entity({ name: 'transactions' })
@Check('"montant" > 0')
@Index('idx_transaction_membre_cle', ['membre', 'cleIdempotence'], {
  unique: true,
  where: 'cle_idempotence IS NOT NULL',
})
export class Transaction {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'enum', enum: TypeTransaction })
  type!: TypeTransaction;

  @Column({ type: 'int' })
  montant!: number;

  @Column({ type: 'int', default: 0 })
  fraisFedapay!: number;

  @Column({ type: 'varchar', unique: true })
  referenceUnique!: string;

  @Column({ type: 'varchar', nullable: true, unique: true })
  idFedapay!: string | null;

  @Column({
    type: 'enum',
    enum: StatutTransaction,
    default: StatutTransaction.EN_ATTENTE,
  })
  statut!: StatutTransaction;

  /**
   * Dépôt : clé choisie par l'application pour cette demande. La même clé
   * renvoyée deux fois donne le même dépôt. Null pour les anciennes versions.
   */
  @Column({ type: 'varchar', length: 64, nullable: true })
  cleIdempotence?: string | null;

  /**
   * Identifiants des jours de cotisation ciblés par ce dépôt (jsonb).
   * Triés à l'écriture pour permettre la comparaison JSON anti-double-clic.
   */
  @Column({ type: 'jsonb', nullable: true })
  joursCibles!: number[] | null;

  /** Moyen de paiement choisi par le membre (retrait, dépôt direct). Null si non précisé. */
  @ManyToOne(() => MoyenPaiement, { nullable: true })
  @JoinColumn({ name: 'moyen_paiement_id' })
  moyenPaiement?: MoyenPaiement | null;

  /**
   * Retrait de cotisation : cycle choisi par le membre (décision du
   * 17/12/2026). Null pour les dépôts et les retraits de projet.
   */
  @ManyToOne(() => Cycle, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cycle_id' })
  @Index('idx_transaction_cycle')
  cycle?: Cycle | null;

  /**
   * Retrait de cotisation : vrai si le membre vide le cycle choisi
   * (« Tout retirer »). Faux pour les dépôts et les retraits partiels.
   */
  @Column({ type: 'boolean', default: false })
  estRetraitTotal!: boolean;

  /**
   * Retrait de cotisation : pénalité (avant échéance) ou retenue (à terme)
   * figée à la demande, appliquée telle quelle à la confirmation. 0 sinon.
   */
  @Column({ type: 'int', default: 0 })
  montantRetenu!: number;

  /** Retrait de cotisation : taux appliqué en pourcentage (ex. 2.75). Null sinon. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: {
      to: (v: number | null) => v,
      from: (v: string | null) => (v === null ? null : Number(v)),
    },
  })
  tauxRetenue!: number | null;

  /**
   * Retrait de cotisation : vrai si le membre vide son cycle en cours avant de
   * l'avoir bouclé (malus du score, `penalite_retrait_cotisation`). Null sinon.
   */
  @Column({ type: 'boolean', nullable: true })
  estAnticipe!: boolean | null;

  /**
   * Épargne ciblée par cette transaction (dépôt ou retrait d'épargne).
   * Null pour les opérations de cotisation. Sert d'aiguillage dans
   * `TransactionService.confirmer()` : si non null, la transaction suit la
   * logique épargne (dépôt ou retrait) au lieu de la logique cotisation.
   */
  @ManyToOne(() => Epargne, (e) => e.transactions, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  epargne!: Epargne | null;

  /**
   * Tontine de groupe (versement ou retrait). Non null : `confirmer()` suit la
   * logique des groupes. Jamais avec une épargne ou un cycle (CHECK en base).
   */
  @ManyToOne(() => Groupe, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'groupe_id' })
  groupe?: Groupe | null;

  /** Versement de groupe : échéances visées, identifiants triés. */
  @Column({ type: 'jsonb', nullable: true })
  echeancesCibles?: number[] | null;

  @CreateDateColumn({ type: 'timestamptz' })
  dateOperation!: Date;

  @ManyToOne(() => Membre, (m) => m.transactions, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  membre!: Membre;

  @OneToMany(() => EcritureComptable, (e) => e.transaction)
  ecrituresComptables!: EcritureComptable[];

  /** Retrait d'épargne payé par cette transaction (côté inverse, optionnel). */
  @OneToOne(() => RetraitEpargne, (r) => r.transaction)
  retraitEpargne?: RetraitEpargne;
}
