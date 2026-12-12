import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Membre } from '../../membre/entities/membre.entity';

/**
 * Preuve qu'un membre a accepté une version d'un texte légal (CGU,
 * politique de confidentialité). Historique : une ligne n'est jamais modifiée,
 * une nouvelle version acceptée ajoute une ligne.
 */
@Entity({ name: 'acceptations_documents' })
@Unique('UQ_acceptation_membre_type_version', ['membreId', 'type', 'version'])
export class AcceptationDocument {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  membreId!: number;

  @ManyToOne(() => Membre, { nullable: false })
  @JoinColumn({ name: 'membre_id' })
  membre?: Membre;

  /** Valeur de `TypeDocumentLegal` (« cgu », « confidentialite »). */
  @Column({ type: 'varchar', length: 30 })
  type!: string;

  @Column({ type: 'varchar', length: 20 })
  version!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  accepteLe!: Date;
}
