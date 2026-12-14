import type { Pays } from '../../pays/entities/pays.entity';

/** Ce qu'il faut savoir d'un pays pour normaliser un numéro. */
export type PaysTelephone = Pick<Pays, 'indicatif' | 'longueurNumero'>;

/**
 * Normalise un numéro de téléphone vers le format de stockage :
 * indicatif du pays + numéro local (ex. Bénin : 229 + 10 chiffres).
 * Accepte :
 *   - le numéro local seul                (0197000000)
 *   - le numéro avec l'indicatif          (2290197000000)
 *   - des formats avec +, espaces, tirets (nettoyés automatiquement)
 * Pour toute autre longueur, les chiffres bruts sont renvoyés tels quels
 * (rétro-compatibilité Swagger / anciens comptes). Voir `estPhoneValide`.
 */
export function normaliserPhone(phone: string, pays: PaysTelephone): string {
  const chiffres = phone.replace(/[\s+-]/g, '');
  if (chiffres.length === pays.longueurNumero) {
    return `${pays.indicatif}${chiffres}`;
  }
  if (
    chiffres.length === pays.indicatif.length + pays.longueurNumero &&
    chiffres.startsWith(pays.indicatif)
  ) {
    return chiffres;
  }
  // Longueur inattendue : on renvoie les chiffres bruts pour ne pas
  // rejeter des comptes créés en dehors du format standard.
  return chiffres;
}

/** Vrai si un numéro normalisé a le format complet du pays (indicatif + local). */
export function estPhoneValide(
  phoneNormalise: string,
  pays: PaysTelephone,
): boolean {
  return (
    /^\d+$/.test(phoneNormalise) &&
    phoneNormalise.length === pays.indicatif.length + pays.longueurNumero &&
    phoneNormalise.startsWith(pays.indicatif)
  );
}
