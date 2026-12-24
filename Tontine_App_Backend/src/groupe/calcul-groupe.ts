import { randomInt } from 'node:crypto';
import { ajouterJours, retirerMois } from '../common/utils/dates.util';
import { RythmeGroupe } from './entities/groupe.entity';

/** Calculs purs de la tontine de groupe (sans base de données). */

export const LONGUEUR_CODE_INVITATION = 8;
/** Sans 0/O, 1/I/L : le code est recopié à la main. */
const ALPHABET_CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function genererCodeInvitation(): string {
  return Array.from(
    { length: LONGUEUR_CODE_INVITATION },
    () => ALPHABET_CODE[randomInt(ALPHABET_CODE.length)],
  ).join('');
}

/** « abcd-2345 » → « ABCD2345 ». */
export function normaliserCodeInvitation(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

/** « 2,5,10 » → [2, 5, 10]. */
export function lireTailles(valeur: string): number[] {
  return valeur.split(',').map(Number);
}

/**
 * Nombre de mains qu'une personne peut prendre : part de la taille du groupe,
 * au moins 1, et jamais tout le groupe.
 */
export function calculerMaxMains(
  nombreMains: number,
  partPourcentage: number,
): number {
  const part = Math.floor((nombreMains * partPourcentage) / 100);
  return Math.max(1, Math.min(part, nombreMains - 1));
}

/**
 * Date du tour `numero` (à partir de 1). Au mois : même jour que le départ, ou
 * dernier jour du mois s'il n'existe pas (31/01 → 28/02 → 31/03). Toujours
 * calculée depuis le départ, pour ne pas rester bloqué au 28.
 */
export function dateDuTour(
  dateDepart: string,
  rythme: RythmeGroupe,
  numero: number,
): string {
  return rythme === RythmeGroupe.SEMAINE
    ? ajouterJours(dateDepart, 7 * (numero - 1))
    : retirerMois(dateDepart, -(numero - 1));
}

/** Tirage au sort équitable (Fisher-Yates, hasard cryptographique). */
export function melanger<T>(elements: readonly T[]): T[] {
  const resultat = [...elements];
  for (let i = resultat.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [resultat[i], resultat[j]] = [resultat[j], resultat[i]];
  }
  return resultat;
}

/** Une entrée par main : [{ 7, 2 mains }, { 9, 1 main }] → [7, 7, 9]. */
export function listerMains(
  membres: readonly { membreId: number; nombreMains: number }[],
): number[] {
  return membres.flatMap((m) =>
    Array.from({ length: m.nombreMains }, () => m.membreId),
  );
}

/** Vrai si `ordre` contient exactement les mains attendues, dans un ordre quelconque. */
export function estOrdreComplet(
  ordre: readonly number[],
  mains: readonly number[],
): boolean {
  const trier = (liste: readonly number[]) =>
    [...liste].sort((a, b) => a - b).join(',');
  return trier(ordre) === trier(mains);
}
