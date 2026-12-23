import {
  BadRequestException,
  HttpException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  estPhoneValide,
  normaliserPhone,
} from '../common/utils/telephone.util';
import type { MoyenPaiement } from '../pays/entities/moyen-paiement.entity';
import type { Pays } from '../pays/entities/pays.entity';
import type { PaysService } from '../pays/pays.service';
import type { IFedapayClient } from './fedapay-client.interface';

/** Paiement Mobile Money demandé directement sur le téléphone du membre. */
export interface PaiementDirect {
  moyen: MoyenPaiement;
  /** Numéro qui paie : indicatif + numéro local. */
  telephone: string;
}

/**
 * FedaPay a refusé la demande de paiement (numéro ou opérateur invalide) :
 * rien n'a été envoyé au membre.
 */
export class PaiementRefuseError extends Error {
  constructor() {
    super('Demande de paiement refusée par FedaPay.');
    this.name = 'PaiementRefuseError';
  }
}

/** FedaPay a refusé le retrait (numéro, montant, solde…) : rien n'est parti. */
export class RetraitRefuseError extends Error {
  constructor() {
    super('Retrait refusé par FedaPay.');
    this.name = 'RetraitRefuseError';
  }
}

/** Erreur à renvoyer au mobile quand le retrait n'a pas pu être envoyé. */
export function erreurLancementRetrait(err: unknown): HttpException {
  return err instanceof RetraitRefuseError
    ? new UnprocessableEntityException(
        'Le retrait a été refusé par le service de paiement. Votre argent reste sur votre compte.',
      )
    : new ServiceUnavailableException('Service de paiement indisponible.');
}

/**
 * Vérifie le moyen et le numéro choisis pour un dépôt. À appeler avant toute
 * écriture en base. Renvoie null si le membre n'a pas choisi de moyen : le
 * dépôt passe alors par la page FedaPay.
 *
 * En sandbox, les numéros de test de FedaPay (8 chiffres) n'ont pas le format
 * réel des pays : seule la présence de 8 à 15 chiffres est exigée.
 */
export async function preparerPaiementDirect(
  choix: { moyenPaiementId?: number; telephonePaiement?: string },
  pays: Pays,
  phoneMembre: string,
  paysService: PaysService,
  estSandbox: boolean,
): Promise<PaiementDirect | null> {
  if (choix.moyenPaiementId === undefined) {
    if (choix.telephonePaiement !== undefined) {
      throw new BadRequestException(
        'Choisissez un moyen de paiement pour ce numéro.',
      );
    }
    return null;
  }

  const moyen = await paysService.moyenDeCollecte(
    pays.code,
    choix.moyenPaiementId,
  );
  const telephone = normaliserPhone(
    choix.telephonePaiement ?? phoneMembre,
    pays,
  );
  if (estPhoneValide(telephone, pays)) return { moyen, telephone };
  if (estSandbox && /^\d{8,15}$/.test(telephone)) {
    return {
      moyen,
      telephone: telephone.startsWith(pays.indicatif)
        ? telephone
        : `${pays.indicatif}${telephone}`,
    };
  }
  throw new BadRequestException(
    `Numéro de téléphone invalide : ${pays.longueurNumero} chiffres attendus.`,
  );
}

/**
 * Lance le paiement d'une transaction FedaPay déjà créée : demande directe sur
 * le téléphone (renvoie null) ou page de paiement (renvoie son adresse).
 */
export async function lancerPaiement(
  client: IFedapayClient,
  idFedapay: string,
  paiement: PaiementDirect | null,
  pays: Pays,
): Promise<string | null> {
  if (paiement) {
    await client.envoyerDemandePaiement({
      idFedapay,
      mode: paiement.moyen.code,
      telephone: paiement.telephone,
      pays,
    });
    return null;
  }
  return (await client.genererLienPaiement(idFedapay)).urlPaiement;
}

/** Erreur à renvoyer au mobile quand le paiement n'a pas pu être lancé. */
export function erreurLancementPaiement(err: unknown): HttpException {
  return err instanceof PaiementRefuseError
    ? new UnprocessableEntityException(
        "La demande de paiement a été refusée. Vérifiez le numéro et l'opérateur.",
      )
    : new ServiceUnavailableException('Service de paiement indisponible.');
}
