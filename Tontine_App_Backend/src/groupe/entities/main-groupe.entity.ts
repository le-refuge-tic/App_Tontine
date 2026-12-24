import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AdhesionGroupe } from './adhesion-groupe.entity';
import { Groupe } from './groupe.entity';

/** Une main d'un groupe lancé. `rang` = numéro du tour où elle reçoit. */
@Entity({ name: 'mains_groupe' })
@Unique('UQ_main_groupe_rang', ['groupe', 'rang'])
export class MainGroupe {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Groupe, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'groupe_id' })
  groupe!: Groupe;

  @ManyToOne(() => AdhesionGroupe, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'adhesion_id' })
  adhesion!: AdhesionGroupe;

  @Column({ type: 'int' })
  rang!: number;
}
