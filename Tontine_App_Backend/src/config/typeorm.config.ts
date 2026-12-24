import { DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from '../common/naming-strategies/snake-naming.strategy';
import { DbConfig } from './configuration';
import { Membre } from '../membre/entities/membre.entity';
import { Souscription } from '../souscription/entities/souscription.entity';
import { Cycle } from '../cycle/entities/cycle.entity';
import { JourCotisation } from '../jour-cotisation/entities/jour-cotisation.entity';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { Transaction } from '../transaction/entities/transaction.entity';
import { EcritureComptable } from '../ecriture-comptable/entities/ecriture-comptable.entity';
import { CaisseApplication } from '../caisse-application/entities/caisse-application.entity';
import { Epargne } from '../epargne/entities/epargne.entity';
import { RetraitEpargne } from '../retrait-epargne/entities/retrait-epargne.entity';
import { Pret } from '../pret/entities/pret.entity';
import { Garantie } from '../garantie/entities/garantie.entity';
import { Remboursement } from '../remboursement/entities/remboursement.entity';
import { ParametreSysteme } from '../parametre-systeme/entities/parametre-systeme.entity';
import { Notification } from '../notification/entities/notification.entity';
import { WebhookFedapay } from '../webhook-fedapay/entities/webhook-fedapay.entity';
import { JetonRafraichissement } from '../jeton-rafraichissement/entities/jeton-rafraichissement.entity';
import { JetonRetraitConsomme } from '../jeton-retrait-consomme/entities/jeton-retrait-consomme.entity';
import { ActionAdmin } from '../admin/entities/action-admin.entity';
import { Pays } from '../pays/entities/pays.entity';
import { MoyenPaiement } from '../pays/entities/moyen-paiement.entity';
import { AcceptationDocument } from '../documents-legaux/entities/acceptation-document.entity';
import { ScoreFiabilite } from '../score/entities/score-fiabilite.entity';
import { DossierKyc } from '../kyc/entities/dossier-kyc.entity';
import { PieceKyc } from '../kyc/entities/piece-kyc.entity';
import { Groupe } from '../groupe/entities/groupe.entity';
import { AdhesionGroupe } from '../groupe/entities/adhesion-groupe.entity';
import { MainGroupe } from '../groupe/entities/main-groupe.entity';
import { TourGroupe } from '../groupe/entities/tour-groupe.entity';
import { EcheanceGroupe } from '../groupe/entities/echeance-groupe.entity';

/** Liste centralisée des 30 entités du projet (27 métier + 3 techniques). */
export const entities = [
  Membre,
  Souscription,
  Cycle,
  JourCotisation,
  Portefeuille,
  Transaction,
  EcritureComptable,
  CaisseApplication,
  Epargne,
  RetraitEpargne,
  Pret,
  Garantie,
  Remboursement,
  ParametreSysteme,
  Notification,
  WebhookFedapay,
  JetonRafraichissement,
  JetonRetraitConsomme,
  ActionAdmin,
  Pays,
  MoyenPaiement,
  AcceptationDocument,
  ScoreFiabilite,
  DossierKyc,
  PieceKyc,
  Groupe,
  AdhesionGroupe,
  MainGroupe,
  TourGroupe,
  EcheanceGroupe,
];

/**
 * Une connexion inutilisée se ferme au bout de 4 minutes (10 s par défaut) :
 * en rouvrir une vers Neon coûte environ 1 s. Rester **sous 5 minutes**, délai
 * au bout duquel Neon met la base en veille (et coupe les connexions).
 */
export const DELAI_CONNEXION_INACTIVE_MS = 4 * 60 * 1000;

/**
 * Construit les options du `DataSource` PostgreSQL partagées par l'application
 * (`TypeOrmModule.forRootAsync`) et par le `data-source.ts` du CLI TypeORM.
 * `synchronize` est TOUJOURS faux : les migrations sont obligatoires.
 */
export function buildDataSourceOptions(db: DbConfig): DataSourceOptions {
  return {
    type: 'postgres',
    host: db.host,
    port: db.port,
    username: db.user,
    password: db.password,
    database: db.database,
    ssl: ['localhost', '127.0.0.1'].includes(db.host) ? false : true,
    synchronize: false,
    namingStrategy: new SnakeNamingStrategy(),
    entities,
    extra: {
      idleTimeoutMillis: DELAI_CONNEXION_INACTIVE_MS,
      keepAlive: true,
    },
    logging:
      process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  };
}
