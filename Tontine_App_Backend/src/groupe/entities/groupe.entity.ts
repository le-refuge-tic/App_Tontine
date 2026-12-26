import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Membre } from '../../membre/entities/membre.entity';
import { Pays } from '../../pays/entities/pays.entity';
import { AdhesionGroupe } from './adhesion-groupe.entity';
import { TourGroupe } from './tour-groupe.entity';

export enum StatutGroupe {
  /** Les membres entrent, l'ordre n'est pas figé. */
  EN_FORMATION = 'en_formation',
  /** Ordre et calendrier figés : plus personne n'entre ni ne sort. */
  LANCE = 'lance',
  /** Annulé par le créateur avant le lancement. */
  ANNULE = 'annule',
  /** Tous les tours sont clôturés. Les retards peuvent encore être payés. */
  TERMINE = 'termine',
}

export enum RythmeGroupe {
  SEMAINE = 'semaine',
  MOIS = 'mois',
}

/** Qui décide de l'ordre dans lequel les mains reçoivent la cagnotte. */
export enum ModeOrdreGroupe {
  /** Tirage au sort par le serveur, au lancement. */
  TIRAGE = 'tirage',
  /** Ordre rangé par le créateur, accepté par chaque membre. */
  CHOISI = 'choisi',
}

/**
 * Tontine de groupe (décisions du 24/12/2026). Une « main » verse `cotisation`
 * à chaque tour et reçoit la cagnotte une fois : autant de tours que de mains.
 * Les limites sont copiées ici à la création : changer un paramètre système ne
 * touche pas un groupe existant.
 */
@Entity({ name: 'groupes' })
export class Groupe {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 60 })
  nom!: string;

  /** Code à partager. Montré seulement au créateur. */
  @Column({ type: 'varchar', length: 8, unique: true })
  codeInvitation!: string;

  @ManyToOne(() => Membre, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'createur_id' })
  createur!: Membre;

  /** Pays du groupe : tous ses membres sont de ce pays (devise, fuseau). */
  @Column({ type: 'varchar', length: 2 })
  codePays!: string;

  @ManyToOne(() => Pays, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'code_pays', referencedColumnName: 'code' })
  pays!: Pays;

  /** Montant versé par main et par tour. */
  @Column({ type: 'int' })
  cotisation!: number;

  /** Taille du groupe, en mains (et non en personnes). */
  @Column({ type: 'int' })
  nombreMains!: number;

  @Column({ type: 'int' })
  maxMainsParPersonne!: number;

  /** Commission sur la cagnotte complète (%), prise une fois par tour. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 0,
    transformer: {
      to: (v: number) => v,
      from: (v: string) => Number(v),
    },
  })
  tauxCommission!: number;

  @Column({ type: 'varchar', length: 10 })
  rythme!: RythmeGroupe;

  @Column({ type: 'varchar', length: 10 })
  modeOrdre!: ModeOrdreGroupe;

  /** Date du premier tour (AAAA-MM-JJ). */
  @Column({ type: 'date' })
  dateDepart!: string;

  @Column({ type: 'varchar', length: 15, default: StatutGroupe.EN_FORMATION })
  statut!: StatutGroupe;

  /**
   * Ordre rangé par le créateur : identifiants des membres, du 1er au dernier
   * tour (un membre y figure autant de fois qu'il a de mains). Remis à null dès
   * qu'un membre entre ou sort.
   */
  @Column({ type: 'jsonb', nullable: true })
  ordrePropose!: number[] | null;

  @CreateDateColumn({ type: 'timestamptz' })
  creeLe!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lanceLe!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  annuleLe!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  termineLe!: Date | null;

  @OneToMany(() => AdhesionGroupe, (a) => a.groupe)
  adhesions!: AdhesionGroupe[];

  @OneToMany(() => TourGroupe, (t) => t.groupe)
  tours!: TourGroupe[];
}
