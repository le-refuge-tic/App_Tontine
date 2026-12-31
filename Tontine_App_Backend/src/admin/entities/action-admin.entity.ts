import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Membre } from '../../membre/entities/membre.entity';

/** Type d'action effectuée par un administrateur (journalisée). */
export enum TypeActionAdmin {
  DEBLOQUER = 'debloquer',
  REINITIALISER_MOT_DE_PASSE = 'reinitialiser_mot_de_passe',
  REINITIALISER_CODE_RETRAIT = 'reinitialiser_code_retrait',
  CHANGER_STATUT = 'changer_statut',
  SUPPRIMER = 'supprimer',
  MODIFIER_PAYS = 'modifier_pays',
  CREER_PARAMETRE = 'creer_parametre',
  MODIFIER_PARAMETRE = 'modifier_parametre',
  VALIDER_KYC = 'valider_kyc',
  REFUSER_KYC = 'refuser_kyc',
  /** Lecture d'une photo d'identité (donnée sensible : on garde qui l'a vue). */
  CONSULTER_PHOTO_KYC = 'consulter_photo_kyc',
  /** Liste téléchargée en CSV (filtres et nombre de lignes dans `details`). */
  EXPORTER = 'exporter',
}

/**
 * Journal des actions d'administration : qui a fait quoi, sur quoi, quand.
 * Écriture seule (jamais modifié ni supprimé). Ne contient jamais de secret
 * (mot de passe temporaire, code). Pour une suppression, `details` garde une
 * copie de ce qui a été supprimé.
 */
@Entity({ name: 'actions_admin' })
export class ActionAdmin {
  @PrimaryGeneratedColumn()
  id!: number;

  /** Administrateur qui a effectué l'action. */
  @ManyToOne(() => Membre, { nullable: false })
  @JoinColumn({ name: 'admin_id' })
  admin!: Membre;

  /** Membre concerné, s'il y en a un (null pour un paramètre système). */
  @ManyToOne(() => Membre, { nullable: true })
  @JoinColumn({ name: 'membre_cible_id' })
  membreCible!: Membre | null;

  @Column({ type: 'varchar', length: 50 })
  action!: TypeActionAdmin;

  /** Entité visée (ex. « cycle », « parametre_systeme »), null pour une action sur un membre. */
  @Column({ type: 'varchar', length: 50, nullable: true })
  entite!: string | null;

  /** Identifiant de l'entité visée (texte : une clé de paramètre n'est pas un nombre). */
  @Column({ type: 'varchar', length: 100, nullable: true })
  entiteId!: string | null;

  /** Détails non sensibles (ancien et nouveau statut, motif, copie supprimée…). */
  @Column({ type: 'jsonb', nullable: true })
  details!: Record<string, unknown> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  dateAction!: Date;
}
