import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Regularite, StatutCycle } from '../../common/enums';
import { Souscription } from '../../souscription/entities/souscription.entity';
import { JourCotisation } from '../../jour-cotisation/entities/jour-cotisation.entity';
import { EcritureComptable } from '../../ecriture-comptable/entities/ecriture-comptable.entity';

/**
 * Cycle de cotisation : du jour de départ choisi par le membre à la veille du
 * même jour le mois suivant (28 à 31 jours, toujours 31 jours de paiement
 * grâce aux coefficients). La mise et la régularité sont figées à l'ouverture.
 */
@Entity({ name: 'cycles' })
@Index('idx_cycle_souscription_numero', ['souscription', 'numero'], {
  unique: true,
})
export class Cycle {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  numero!: number;

  /** Mise de base figée à l'ouverture du cycle. */
  @Column({ type: 'int' })
  miseBase!: number;

  /** Régularité figée à l'ouverture du cycle. */
  @Column({ type: 'enum', enum: Regularite })
  regularite!: Regularite;

  @Column({ type: 'date' })
  dateDebut!: string;

  @Column({ type: 'date' })
  dateFin!: string;

  @Column({ type: 'int' })
  fondsCaisseRetenu!: number;

  @Column({ type: 'enum', enum: StatutCycle, default: StatutCycle.EN_COURS })
  statut!: StatutCycle;

  /**
   * Jour où un retrait a fermé ce cycle avant sa fin (AAAA-MM-JJ, fuseau du
   * pays). Null sinon. Le score ne compte la régularité que jusqu'à ce jour.
   */
  @Column({ type: 'date', nullable: true })
  fermeLe!: string | null;

  /** Nombre de rappels « nouveau cycle ? » déjà envoyés (0, 1 ou 2). */
  @Column({ type: 'int', default: 0 })
  rappelsEnvoyes!: number;

  @ManyToOne(() => Souscription, (s) => s.cycles, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  souscription!: Souscription;

  /**
   * Jours de cotisation du cycle. Cascade d'insertion uniquement (jamais de
   * suppression en cascade) : la suppression d'un cycle reste interdite par
   * `onDelete: RESTRICT` côté enfant.
   */
  @OneToMany(() => JourCotisation, (j) => j.cycle, { cascade: ['insert'] })
  jourCotisations!: JourCotisation[];

  @OneToMany(() => EcritureComptable, (e) => e.cycle)
  ecrituresComptables!: EcritureComptable[];
}
