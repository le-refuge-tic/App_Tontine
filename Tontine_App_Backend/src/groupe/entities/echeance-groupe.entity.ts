import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { MainGroupe } from './main-groupe.entity';
import { TourGroupe } from './tour-groupe.entity';

export enum StatutEcheanceGroupe {
  A_PAYER = 'a_payer',
  PAYEE = 'payee',
}

/** Versement attendu d'une main pour un tour. Payée par le lot 2 (argent). */
@Entity({ name: 'echeances_groupe' })
@Check('CHK_echeance_groupe_montant', '"montant" > 0')
@Unique('UQ_echeance_groupe_tour_main', ['tour', 'main'])
export class EcheanceGroupe {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => TourGroupe, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tour_id' })
  tour!: TourGroupe;

  @ManyToOne(() => MainGroupe, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'main_id' })
  main!: MainGroupe;

  @Column({ type: 'int' })
  montant!: number;

  @Column({
    type: 'varchar',
    length: 10,
    default: StatutEcheanceGroupe.A_PAYER,
  })
  statut!: StatutEcheanceGroupe;
}
