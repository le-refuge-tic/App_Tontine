import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Membre } from '../../membre/entities/membre.entity';
import { PieceKyc } from './piece-kyc.entity';

/** Statut d'un dossier de vérification d'identité (KYC). */
export enum StatutKyc {
  /** Envoyé par le membre, pas encore examiné par un administrateur. */
  EN_ATTENTE = 'en_attente',
  VERIFIE = 'verifie',
  /** Refusé avec un motif : le membre peut envoyer un nouveau dossier. */
  REFUSE = 'refuse',
}

/** Pièce d'identité présentée. Le passeport n'a pas de verso. */
export enum TypePieceIdentite {
  CARTE_IDENTITE = 'carte_identite',
  PASSEPORT = 'passeport',
  PERMIS_CONDUIRE = 'permis_conduire',
  AUTRE = 'autre',
}

/**
 * Dossier KYC d'un membre (décisions du 21/12/2026). Un membre peut en avoir
 * plusieurs (dossier refusé puis renvoyé) : le plus récent fait foi. Au plus
 * un dossier `en_attente` ou `verifie` par membre (index unique partiel, voir
 * la migration `Kyc`). Jamais supprimé : c'est l'historique des vérifications.
 *
 * Les photos ne sont pas en base : seulement leur clé dans le stockage externe
 * (`pieces_kyc`).
 */
@Entity({ name: 'dossiers_kyc' })
@Index('IDX_dossiers_kyc_membre', ['membre'])
export class DossierKyc {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Membre, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'membre_id' })
  membre!: Membre;

  @Column({ type: 'enum', enum: StatutKyc, default: StatutKyc.EN_ATTENTE })
  statut!: StatutKyc;

  @Column({ type: 'varchar', length: 150 })
  nomComplet!: string;

  /** AAAA-MM-JJ. */
  @Column({ type: 'date' })
  dateNaissance!: string;

  @Column({ type: 'varchar', length: 255 })
  adresse!: string;

  @Column({ type: 'varchar', length: 30 })
  typePiece!: TypePieceIdentite;

  @Column({ type: 'varchar', length: 50 })
  numeroPiece!: string;

  /** Motif donné par l'administrateur, montré au membre. */
  @Column({ type: 'text', nullable: true })
  motifRefus!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  soumisLe!: Date;

  /** Date de la validation ou du refus. */
  @Column({ type: 'timestamptz', nullable: true })
  decideLe!: Date | null;

  /** Administrateur qui a validé ou refusé. */
  @ManyToOne(() => Membre, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'decide_par_id' })
  decidePar!: Membre | null;

  @OneToMany(() => PieceKyc, (p) => p.dossier)
  pieces!: PieceKyc[];
}
