import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { MoyenPaiement } from './moyen-paiement.entity';

/**
 * Pays où l'application fonctionne. Tout ce qui dépend du pays (téléphone,
 * fuseau horaire, devise, moyens de paiement) est lu ici : aucun pays n'est
 * écrit en dur dans le code. Ajouter un pays = ajouter une ligne (migration ou
 * endpoint admin), sans modifier le code.
 */
@Entity({ name: 'pays' })
export class Pays {
  /** Code ISO 3166-1 alpha-2 (ex. « BJ »). Envoyé tel quel au fournisseur de paiement. */
  @PrimaryColumn({ type: 'varchar', length: 2 })
  code!: string;

  @Column({ type: 'varchar', length: 100 })
  nom!: string;

  /** Indicatif téléphonique, sans « + » (ex. « 229 »). */
  @Column({ type: 'varchar', length: 4 })
  indicatif!: string;

  /** Nombre de chiffres du numéro local, sans l'indicatif (ex. 10 au Bénin). */
  @Column({ type: 'int' })
  longueurNumero!: number;

  /** Fuseau horaire IANA (ex. « Africa/Porto-Novo »). Sert aux jours et aux cycles. */
  @Column({ type: 'varchar', length: 50 })
  fuseau!: string;

  /** Code ISO 4217 de la devise (ex. « XOF »). */
  @Column({ type: 'varchar', length: 3 })
  codeDevise!: string;

  /** Symbole affiché après les montants (ex. « FCFA »). */
  @Column({ type: 'varchar', length: 10 })
  symboleDevise!: string;

  /**
   * Pays ouvert aux inscriptions. Un pays ne peut être activé que s'il a au
   * moins un moyen de paiement actif qui permet le retrait.
   */
  @Column({ type: 'boolean', default: false })
  actif!: boolean;

  @OneToMany(() => MoyenPaiement, (m) => m.pays)
  moyensPaiement?: MoyenPaiement[];
}
