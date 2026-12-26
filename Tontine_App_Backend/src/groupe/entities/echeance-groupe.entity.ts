import { Membre } from '../../membre/entities/membre.entity';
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
  /** Part du bénéficiaire dans son propre tour, réglée sans argent. */
  COMPENSEE = 'compensee',
}

/** Versement attendu d'une main pour un tour. */
@Entity({ name: 'echeances_groupe' })
@Check('CHK_echeance_groupe_montant', '"montant" > 0')
@Check('CHK_echeance_groupe_paye', '"montant_paye" BETWEEN 0 AND "montant"')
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

  /** Déjà reçu : par versement, ou déduit d'une cagnotte (parfois en partie). */
  @Column({ type: 'int', default: 0 })
  montantPaye!: number;

  /** Créateur du groupe qui a payé à la place du membre. Null sinon. */
  @ManyToOne(() => Membre, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'paye_par_id' })
  payePar?: Membre | null;

  @Column({
    type: 'varchar',
    length: 10,
    default: StatutEcheanceGroupe.A_PAYER,
  })
  statut!: StatutEcheanceGroupe;
}
