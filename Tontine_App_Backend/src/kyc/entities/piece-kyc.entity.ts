import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DossierKyc } from './dossier-kyc.entity';

/** Photo d'un dossier KYC. */
export enum TypePhotoKyc {
  RECTO = 'recto',
  VERSO = 'verso',
  SELFIE = 'selfie',
}

/**
 * Photo d'un dossier KYC. Le fichier est dans le stockage externe (privé) ;
 * la base ne garde que sa clé. Seul un administrateur peut la lire, par le
 * serveur (`GET /admin/kyc/:id/photos/:type`), et chaque lecture est
 * journalisée.
 */
@Entity({ name: 'pieces_kyc' })
@Index('UQ_piece_kyc_dossier_type', ['dossier', 'type'], { unique: true })
export class PieceKyc {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => DossierKyc, (d) => d.pieces, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'dossier_id' })
  dossier!: DossierKyc;

  @Column({ type: 'varchar', length: 10 })
  type!: TypePhotoKyc;

  /** Clé du fichier dans le stockage externe. Jamais montrée au membre. */
  @Column({ type: 'varchar', length: 255, select: false })
  cleStockage!: string;

  /** Déduit du contenu du fichier, pas de ce qu'annonce l'application. */
  @Column({ type: 'varchar', length: 50 })
  typeMime!: string;

  /** Taille en octets. */
  @Column({ type: 'int' })
  taille!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  creeLe!: Date;
}
