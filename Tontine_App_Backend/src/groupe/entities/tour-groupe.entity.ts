import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Groupe } from './groupe.entity';
import { MainGroupe } from './main-groupe.entity';

export enum StatutTourGroupe {
  OUVERT = 'ouvert',
  /** Cagnotte attribuée. Un versement en retard va au même bénéficiaire. */
  CLOTURE = 'cloture',
}

/** Un tour : date limite des versements et main qui reçoit la cagnotte. */
@Entity({ name: 'tours_groupe' })
@Unique('UQ_tour_groupe_numero', ['groupe', 'numero'])
export class TourGroupe {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Groupe, (g) => g.tours, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'groupe_id' })
  groupe!: Groupe;

  @Column({ type: 'int' })
  numero!: number;

  /** AAAA-MM-JJ, au fuseau du pays du groupe. */
  @Column({ type: 'date' })
  dateEcheance!: string;

  @OneToOne(() => MainGroupe, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'beneficiaire_id' })
  beneficiaire!: MainGroupe;

  @Column({ type: 'varchar', length: 10, default: StatutTourGroupe.OUVERT })
  statut!: StatutTourGroupe;

  @Column({ type: 'timestamptz', nullable: true })
  clotureLe!: Date | null;

  /** Commission déjà prise (clôture, ou premier argent reçu ensuite). */
  @Column({ type: 'int', default: 0 })
  commission!: number;

  @Column({ type: 'timestamptz', nullable: true })
  rappelEnvoyeLe!: Date | null;
}
