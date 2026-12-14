import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Membre } from '../../membre/entities/membre.entity';
import type { CritereScore, NiveauScore } from '../calcul-score';

/**
 * Historique du score de fiabilité : une ligne par membre et par jour
 * (calcul de nuit). Vu seulement par l'admin ; le membre voit son score
 * actuel, calculé à la demande.
 */
@Entity({ name: 'scores_fiabilite' })
@Index('UQ_score_membre_date', ['membre', 'date'], { unique: true })
export class ScoreFiabilite {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Membre, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'membre_id' })
  membre!: Membre;

  /** Jour du calcul (AAAA-MM-JJ, fuseau du pays du membre). */
  @Column({ type: 'date' })
  date!: string;

  /** Null : en construction ou indisponible. */
  @Column({ type: 'int', nullable: true })
  score!: number | null;

  @Column({ type: 'varchar', length: 20 })
  niveau!: NiveauScore;

  @Column({ type: 'jsonb' })
  criteres!: CritereScore[];

  @CreateDateColumn({ type: 'timestamptz' })
  calculeLe!: Date;
}
