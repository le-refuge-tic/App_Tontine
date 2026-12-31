import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Role,
  StatutMembre,
  StatutTransaction,
  TypeTransaction,
} from '../common/enums';
import { STATUT_KYC_MEMBRE, StatutKycMembre } from '../kyc/etat-kyc.util';
import { Membre } from '../membre/entities/membre.entity';
import { Pays } from '../pays/entities/pays.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { enCsv, masquerTelephone, ValeurCsv } from './csv.util';
import { FiltresMembresDto, FiltresTransactionsDto } from './dto/admin.dto';
import { ActionAdmin, TypeActionAdmin } from './entities/action-admin.entity';
import { filtrerMembres, filtrerTransactions } from './filtres-admin';

/** Au-delà, l'export est refusé (jamais coupé en silence). */
export const LIGNES_EXPORT_MAX = 10_000;

const TYPES: Record<TypeTransaction, string> = {
  [TypeTransaction.DEPOT]: 'Dépôt',
  [TypeTransaction.RETRAIT]: 'Retrait',
};
const STATUTS: Record<StatutTransaction, string> = {
  [StatutTransaction.EN_ATTENTE]: 'En attente',
  [StatutTransaction.REUSSI]: 'Réussie',
  [StatutTransaction.ECHOUE]: 'Échouée',
  [StatutTransaction.ANNULE]: 'Annulée',
};
const STATUTS_COMPTE: Record<StatutMembre, string> = {
  [StatutMembre.ACTIF]: 'Actif',
  [StatutMembre.SUSPENDU]: 'Suspendu',
  [StatutMembre.CLOTURE]: 'Clôturé',
};
const STATUTS_IDENTITE: Record<StatutKycMembre, string> = {
  a_faire: 'Pas faite',
  en_attente: 'À vérifier',
  verifie: 'Vérifiée',
  refuse: 'Refusée',
};

interface LigneTransaction {
  id: number;
  jour: string;
  heure: string;
  type: TypeTransaction;
  statut: StatutTransaction;
  montant: number;
  frais: number;
  retenue: number;
  reference: string;
  idFedapay: string | null;
  membreId: number;
  nom: string;
  phone: string;
  pays: string;
  devise: string;
  projet: string | null;
  groupe: string | null;
  cycle: number | null;
  moyen: string | null;
}

interface LigneMembre {
  id: number;
  nom: string;
  phone: string;
  role: Role;
  pays: string;
  devise: string;
  jour: string;
  statut: StatutMembre;
  kyc: StatutKycMembre;
  cotisation: number;
  projets: number;
  groupes: number;
}

const concerne = (l: LigneTransaction): string => {
  if (l.groupe) return `Groupe « ${l.groupe} »`;
  return l.projet ? `Projet « ${l.projet} »` : 'Cotisation';
};

/**
 * Exports CSV du site admin : mêmes lignes que la liste affichée, téléphones
 * masqués. Chaque export est inscrit au journal AVANT d'être envoyé.
 */
@Injectable()
export class ExportService {
  constructor(
    @InjectRepository(Membre)
    private readonly membreRepo: Repository<Membre>,
  ) {}

  async transactions(
    adminId: number,
    f: FiltresTransactionsDto,
  ): Promise<string> {
    const qb = this.membreRepo.manager
      .getRepository(Transaction)
      .createQueryBuilder('tx')
      .innerJoin('tx.membre', 'm')
      .innerJoin(Pays, 'p', 'p.code = m.code_pays')
      .leftJoin('tx.epargne', 'e')
      .leftJoin('tx.groupe', 'gr')
      .leftJoin('tx.cycle', 'cy')
      .leftJoin('tx.moyenPaiement', 'mp')
      .select('tx.id', 'id')
      .addSelect(
        `to_char(tx.date_operation AT TIME ZONE p.fuseau, 'DD/MM/YYYY')`,
        'jour',
      )
      .addSelect(
        `to_char(tx.date_operation AT TIME ZONE p.fuseau, 'HH24:MI')`,
        'heure',
      )
      .addSelect('tx.type', 'type')
      .addSelect('tx.statut', 'statut')
      .addSelect('tx.montant', 'montant')
      .addSelect('tx.fraisFedapay', 'frais')
      .addSelect('tx.montantRetenu', 'retenue')
      .addSelect('tx.referenceUnique', 'reference')
      .addSelect('tx.idFedapay', 'idFedapay')
      .addSelect('m.id', 'membreId')
      .addSelect('m.nom', 'nom')
      .addSelect('m.phone', 'phone')
      .addSelect('p.nom', 'pays')
      .addSelect('p.symboleDevise', 'devise')
      .addSelect('e.nom', 'projet')
      .addSelect('gr.nom', 'groupe')
      .addSelect('cy.numero', 'cycle')
      .addSelect('mp.libelle', 'moyen')
      .orderBy('tx.dateOperation', 'DESC')
      .addOrderBy('tx.id', 'DESC')
      .limit(LIGNES_EXPORT_MAX + 1);
    const lignes = await filtrerTransactions(
      qb,
      f,
    ).getRawMany<LigneTransaction>();
    await this.noter(adminId, 'transactions', f, lignes.length);
    return enCsv(
      [
        'N°',
        'Date',
        'Heure',
        'Type',
        'Statut',
        'Concerne',
        'Cycle n°',
        'N° membre',
        'Membre',
        'Téléphone',
        'Pays',
        'Montant',
        'Frais FedaPay',
        'Pénalité ou retenue',
        'Devise',
        'Moyen de paiement',
        'Référence',
        'N° FedaPay',
      ],
      lignes.map((l): ValeurCsv[] => [
        l.id,
        l.jour,
        l.heure,
        TYPES[l.type],
        STATUTS[l.statut],
        concerne(l),
        l.cycle,
        l.membreId,
        l.nom,
        masquerTelephone(l.phone),
        l.pays,
        l.montant,
        l.frais,
        l.retenue,
        l.devise,
        l.moyen,
        l.reference,
        l.idFedapay,
      ]),
    );
  }

  async membres(adminId: number, f: FiltresMembresDto): Promise<string> {
    const qb = this.membreRepo
      .createQueryBuilder('m')
      .innerJoin(Pays, 'p', 'p.code = m.code_pays')
      .leftJoin('m.portefeuille', 'pf')
      .select('m.id', 'id')
      .addSelect('m.nom', 'nom')
      .addSelect('m.phone', 'phone')
      .addSelect('m.role', 'role')
      .addSelect('p.nom', 'pays')
      .addSelect('p.symboleDevise', 'devise')
      .addSelect(
        `to_char(m.date_inscription AT TIME ZONE p.fuseau, 'DD/MM/YYYY')`,
        'jour',
      )
      .addSelect('m.statut', 'statut')
      .addSelect(STATUT_KYC_MEMBRE, 'kyc')
      .addSelect('COALESCE(pf.solde_cotisation, 0)', 'cotisation')
      .addSelect('COALESCE(pf.solde_epargne, 0)', 'projets')
      .addSelect('COALESCE(pf.solde_groupe, 0)', 'groupes')
      .limit(LIGNES_EXPORT_MAX + 1);
    const lignes = await filtrerMembres(qb, f).getRawMany<LigneMembre>();
    await this.noter(adminId, 'membres', f, lignes.length);
    return enCsv(
      [
        'N°',
        'Nom',
        'Téléphone',
        'Rôle',
        'Pays',
        'Inscrit le',
        'Statut',
        'Identité (KYC)',
        'Solde cotisations',
        'Solde projets',
        'Solde groupes',
        'Solde total',
        'Devise',
      ],
      lignes.map((l): ValeurCsv[] => [
        l.id,
        l.nom,
        masquerTelephone(l.phone),
        l.role === Role.ADMIN ? 'Administrateur' : 'Membre',
        l.pays,
        l.jour,
        STATUTS_COMPTE[l.statut],
        l.role === Role.ADMIN ? '' : STATUTS_IDENTITE[l.kyc],
        l.cotisation,
        l.projets,
        l.groupes,
        l.cotisation + l.projets + l.groupes,
        l.devise,
      ]),
    );
  }

  /** Refuse un export trop long, puis l'inscrit au journal. */
  private async noter(
    adminId: number,
    entite: string,
    filtres: object,
    lignes: number,
  ): Promise<void> {
    if (lignes > LIGNES_EXPORT_MAX) {
      throw new UnprocessableEntityException(
        `Plus de ${LIGNES_EXPORT_MAX} lignes : ajoutez un filtre avant d'exporter.`,
      );
    }
    const repo = this.membreRepo.manager.getRepository(ActionAdmin);
    await repo.save(
      repo.create({
        admin: { id: adminId },
        membreCible: null,
        action: TypeActionAdmin.EXPORTER,
        entite,
        details: { filtres: { ...filtres }, lignes },
      }),
    );
  }
}
