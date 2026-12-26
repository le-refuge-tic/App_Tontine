import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  type EntityManager,
} from 'typeorm';
import { SensEcriture, TypeEcriture } from '../../common/enums';
import { Membre } from '../../membre/entities/membre.entity';
import { Transaction } from '../../transaction/entities/transaction.entity';
import { Cycle } from '../../cycle/entities/cycle.entity';
import { Groupe } from '../../groupe/entities/groupe.entity';
import { Pret } from '../../pret/entities/pret.entity';
import { Remboursement } from '../../remboursement/entities/remboursement.entity';
import { CaisseApplication } from '../../caisse-application/entities/caisse-application.entity';

/**
 * Écriture comptable du grand livre : IMMUABLE. Une écriture ne se modifie ni
 * ne se supprime ; une erreur se corrige par une écriture inverse. Aucune route
 * PATCH ni DELETE.
 *
 * Une écriture est liée à un cycle, ou à un prêt, ou à aucun des deux, mais
 * jamais aux deux à la fois (contrainte CHECK en base).
 */
@Entity({ name: 'ecritures_comptables' })
@Check('"montant" > 0')
@Check('NOT ("cycle_id" IS NOT NULL AND "pret_id" IS NOT NULL)')
export class EcritureComptable {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'enum', enum: TypeEcriture })
  type!: TypeEcriture;

  @Column({ type: 'int' })
  montant!: number;

  @Column({ type: 'enum', enum: SensEcriture })
  sens!: SensEcriture;

  @Column({ type: 'varchar' })
  description!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  date!: Date;

  @ManyToOne(() => Membre, (m) => m.ecrituresComptables, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  membre!: Membre;

  @ManyToOne(() => Transaction, (t) => t.ecrituresComptables, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  transaction!: Transaction | null;

  @ManyToOne(() => Cycle, (c) => c.ecrituresComptables, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  cycle!: Cycle | null;

  @ManyToOne(() => Pret, (p) => p.ecrituresComptables, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  pret!: Pret | null;

  @ManyToOne(() => Remboursement, (r) => r.ecrituresComptables, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  remboursement!: Remboursement | null;

  /** Tontine de groupe concernée. */
  @ManyToOne(() => Groupe, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'groupe_id' })
  groupe?: Groupe | null;

  /** Caisse d'application associée (côté inverse, optionnel). */
  @OneToOne(() => CaisseApplication, (c) => c.ecritureComptable)
  caisseApplication?: CaisseApplication;

  /**
   * SEULE voie d'écriture dans le grand livre. Crée toujours une nouvelle ligne
   * (jamais de mise à jour), dans la transaction du `manager` fourni, après
   * avoir vérifié les règles : montant entier strictement positif, et pas à la
   * fois un cycle et un prêt. Une violation est une erreur de programmation :
   * on refuse d'écrire plutôt que de corrompre le grand livre.
   */
  static async enregistrer(
    manager: EntityManager,
    donnees: DonneesEcriture,
  ): Promise<EcritureComptable> {
    if (!Number.isInteger(donnees.montant) || donnees.montant <= 0) {
      throw new Error(
        `Grand livre : montant invalide (${donnees.montant}) pour une écriture « ${donnees.type} » ; un entier > 0 est obligatoire.`,
      );
    }
    if (donnees.cycle && donnees.pret) {
      throw new Error(
        'Grand livre : une écriture ne peut pas viser à la fois un cycle et un prêt.',
      );
    }
    if (donnees.date && donnees.date.getTime() > Date.now()) {
      throw new Error(
        'Grand livre : une écriture ne peut pas porter une date dans le futur.',
      );
    }
    const repo = manager.getRepository(EcritureComptable);
    return repo.save(
      repo.create({
        type: donnees.type,
        montant: donnees.montant,
        sens: donnees.sens,
        description: donnees.description,
        membre: donnees.membre,
        transaction: donnees.transaction ?? null,
        cycle: donnees.cycle ?? null,
        pret: donnees.pret ?? null,
        remboursement: donnees.remboursement ?? null,
        ...(donnees.groupe ? { groupe: donnees.groupe } : {}),
        // Sans date fournie, la base date l'écriture (cas normal).
        ...(donnees.date ? { date: donnees.date } : {}),
      }),
    );
  }
}

/** Données d'une nouvelle écriture (les liens se donnent par identifiant). */
export interface DonneesEcriture {
  type: TypeEcriture;
  montant: number;
  sens: SensEcriture;
  description: string;
  membre: { id: number };
  transaction?: { id: number } | null;
  cycle?: { id: number } | null;
  pret?: { id: number } | null;
  remboursement?: { id: number } | null;
  groupe?: { id: number } | null;
  /**
   * Date de l'écriture, RÉSERVÉE AUX SEEDS DE DÉVELOPPEMENT (historique passé).
   * Le code de production ne la fournit jamais : la base date l'écriture.
   * Une date dans le futur est refusée.
   */
  date?: Date;
}
