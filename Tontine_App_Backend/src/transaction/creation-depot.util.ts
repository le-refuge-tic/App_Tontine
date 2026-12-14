import { EntityManager, Repository } from 'typeorm';
import { StatutTransaction } from '../common/enums';
import { Portefeuille } from '../portefeuille/entities/portefeuille.entity';
import { Transaction } from './entities/transaction.entity';

/**
 * Exécute `action` en étant seul à agir pour ce membre (même verrou que les
 * confirmations et les retraits).
 *
 * Indispensable pour créer un dépôt : « existe-t-il déjà un dépôt en attente ? »
 * puis « je le crée » doivent former un seul geste. Sinon deux demandes arrivées
 * ensemble (double appui, réveil du serveur) créent deux dépôts.
 *
 * Dans `action`, n'utiliser que `manager`, et ne jamais appeler FedaPay : le
 * verrou serait gardé pendant tout l'appel.
 */
export function avecVerrouMembre<T>(
  repo: Repository<Transaction>,
  membreId: number,
  action: (manager: EntityManager) => Promise<T>,
): Promise<T> {
  return repo.manager.transaction(async (manager) => {
    await manager
      .getRepository(Portefeuille)
      .createQueryBuilder('p')
      .setLock('pessimistic_write')
      .where('p.membre_id = :membreId', { membreId })
      .getOne();
    return action(manager);
  });
}

/**
 * Dépôt déjà créé avec cette clé, quel que soit son statut : la même demande,
 * renvoyée par l'application parce qu'elle n'avait pas reçu la réponse.
 */
export async function depotDeLaCle(
  repo: Repository<Transaction>,
  membreId: number,
  cle: string | undefined,
): Promise<Transaction | null> {
  if (!cle) return null;
  return repo.findOne({
    where: { cleIdempotence: cle, membre: { id: membreId } },
    relations: { epargne: true },
  });
}

/**
 * Enregistre l'identifiant FedaPay. Faux si le membre a annulé le dépôt
 * entre-temps : le paiement ne doit alors pas être lancé.
 */
export async function rattacherFedapay(
  repo: Repository<Transaction>,
  tx: Transaction,
  idFedapay: string,
): Promise<boolean> {
  const { affected } = await repo.update(
    { id: tx.id, statut: StatutTransaction.EN_ATTENTE },
    { idFedapay },
  );
  if (affected === 0) {
    tx.statut = StatutTransaction.ANNULE;
    return false;
  }
  tx.idFedapay = idFedapay;
  return true;
}

/** Paiement impossible à lancer : `echoue`, sans écraser un autre statut. */
export async function marquerEchoue(
  repo: Repository<Transaction>,
  tx: Transaction,
): Promise<void> {
  await repo.update(
    { id: tx.id, statut: StatutTransaction.EN_ATTENTE },
    { statut: StatutTransaction.ECHOUE },
  );
  tx.statut = StatutTransaction.ECHOUE;
}
