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
import { Groupe } from './groupe.entity';

/**
 * Présence d'un membre dans un groupe. Jamais supprimée : un départ (avant le
 * lancement seulement) remplit `quitteLe`. Au plus une adhésion en cours par
 * membre et par groupe (index unique partiel).
 */
@Entity({ name: 'adhesions_groupe' })
@Index('UQ_adhesion_groupe_en_cours', ['groupe', 'membre'], {
  unique: true,
  where: '"quitte_le" IS NULL',
})
@Index('IDX_adhesions_groupe_membre', ['membre'])
export class AdhesionGroupe {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => Groupe, (g) => g.adhesions, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'groupe_id' })
  groupe!: Groupe;

  @ManyToOne(() => Membre, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'membre_id' })
  membre!: Membre;

  @Column({ type: 'int' })
  nombreMains!: number;

  /** Version des règles acceptées en entrant (`regles-groupe.ts`). */
  @Column({ type: 'varchar', length: 20 })
  versionRegles!: string;

  /** Date d'entrée, et donc d'acceptation des règles. */
  @CreateDateColumn({ type: 'timestamptz' })
  rejointLe!: Date;

  /** Ordre choisi : date à laquelle ce membre a accepté l'ordre proposé. */
  @Column({ type: 'timestamptz', nullable: true })
  ordreAccepteLe!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  quitteLe!: Date | null;
}
