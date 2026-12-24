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
}
