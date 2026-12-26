import { BadRequestException } from '@nestjs/common';

/**
 * Forme attendue de la valeur d'un paramètre système. Sans règle, un
 * paramètre accepte tout texte non vide.
 *   - `entier`     : nombre entier entre `min` et `max` (ex. mise minimale) ;
 *   - `pourcentage`: nombre de 0 à 100, deux décimales au plus, point comme
 *                    séparateur (ex. « 2.75 » pour 2,75 %) ;
 *   - `liste_entiers` : nombres entiers entre `min` et `max`, séparés par des
 *                    virgules, triés et sans doublon (ex. « 2,5,10 »).
 */
export type RegleParametre =
  | { nature: 'entier'; min: number; max: number }
  | { nature: 'liste_entiers'; min: number; max: number }
  | { nature: 'pourcentage' };

const POURCENTAGE: RegleParametre = { nature: 'pourcentage' };

/**
 * Règles des paramètres lus par le code. Une valeur hors règle ferait échouer
 * ou fausser des opérations (souscription, retrait, connexion…).
 */
export const REGLES_PARAMETRES: Readonly<Record<string, RegleParametre>> = {
  // Montants (entiers, devise du pays)
  mise_minimale: { nature: 'entier', min: 1, max: 10_000_000 },
  epargne_minimale: { nature: 'entier', min: 1, max: 10_000_000 },
  // Cotisation
  jours_par_mois: { nature: 'entier', min: 28, max: 31 },
  // Rappels « nouveau cycle ? » (jours avant la fin du cycle)
  rappel_fin_cycle_1: { nature: 'entier', min: 1, max: 27 },
  rappel_fin_cycle_2: { nature: 'entier', min: 1, max: 27 },
  // Taux
  penalite_epargne_anticipee: POURCENTAGE,
  retenue_epargne_echeance: POURCENTAGE,
  penalite_retrait_cotisation: POURCENTAGE,
  retenue_retrait_cotisation: POURCENTAGE,
  pourcentage_frais_fedapay: POURCENTAGE,
  pourcentage_frais_retrait: POURCENTAGE,
  // Score de fiabilité (poids, points et seuils sur 100)
  score_periode_mois: { nature: 'entier', min: 1, max: 36 },
  score_poids_regularite: { nature: 'entier', min: 0, max: 100 },
  score_poids_cycles_boucles: { nature: 'entier', min: 0, max: 100 },
  score_poids_retraits: { nature: 'entier', min: 0, max: 100 },
  score_poids_anciennete: { nature: 'entier', min: 0, max: 100 },
  score_poids_projets: { nature: 'entier', min: 0, max: 100 },
  score_points_par_retrait_penalise: { nature: 'entier', min: 0, max: 100 },
  score_seuil_correct: { nature: 'entier', min: 0, max: 100 },
  score_seuil_fiable: { nature: 'entier', min: 0, max: 100 },
  score_seuil_tres_fiable: { nature: 'entier', min: 0, max: 100 },
  // KYC : retraits sans identité vérifiée (cumul sur la durée, devise du pays)
  plafond_retrait_sans_kyc: { nature: 'entier', min: 0, max: 100_000_000 },
  duree_plafond_retrait_sans_kyc_jours: { nature: 'entier', min: 1, max: 365 },
  // Tontine de groupe (lus à la création : un groupe existant garde ses règles)
  groupe_tailles: { nature: 'liste_entiers', min: 2, max: 50 },
  groupe_cotisation_minimale: { nature: 'entier', min: 1, max: 10_000_000 },
  groupe_cagnotte_maximale: { nature: 'entier', min: 1, max: 100_000_000 },
  groupe_part_mains_par_personne: POURCENTAGE,
  groupe_commission: POURCENTAGE,
  // Prêts
  mois_regularite_pret: { nature: 'entier', min: 0, max: 120 },
  multiplicateur_pret: { nature: 'entier', min: 1, max: 100 },
  // Sécurité
  max_tentatives_connexion: { nature: 'entier', min: 1, max: 20 },
  duree_blocage_connexion_minutes: { nature: 'entier', min: 1, max: 1440 },
  max_tentatives_code_retrait: { nature: 'entier', min: 1, max: 20 },
  duree_blocage_code_retrait_minutes: { nature: 'entier', min: 1, max: 1440 },
};

/**
 * Paramètres enregistrés mais lus par aucun code (prêts pas encore codés ; les
 * 31 jours d'un cycle sont fixes). À retirer d'ici dès qu'un code les lit.
 */
export const PARAMETRES_SANS_EFFET: ReadonlySet<string> = new Set([
  'jours_par_mois',
  'mois_regularite_pret',
  'multiplicateur_pret',
]);

/** Longueur maximale d'une valeur sans règle (texte libre). */
const LONGUEUR_MAX_TEXTE = 255;

/**
 * Vérifie la valeur d'un paramètre selon sa règle et la renvoie sous forme
 * normalisée (ex. « 0500 » → « 500 », « 5.50 » → « 5.5 »). Lève une 400 avec
 * un message clair sinon.
 */
export function normaliserValeurParametre(cle: string, valeur: string): string {
  const texte = valeur.trim();
  const regle = REGLES_PARAMETRES[cle];

  if (!regle) {
    if (texte.length === 0 || texte.length > LONGUEUR_MAX_TEXTE) {
      throw new BadRequestException(
        `La valeur de « ${cle} » doit contenir entre 1 et ${LONGUEUR_MAX_TEXTE} caractères.`,
      );
    }
    return texte;
  }

  if (regle.nature === 'entier') {
    const n = /^\d+$/.test(texte) ? Number(texte) : NaN;
    if (!Number.isSafeInteger(n) || n < regle.min || n > regle.max) {
      throw new BadRequestException(
        `« ${cle} » doit être un nombre entier entre ${regle.min} et ${regle.max} (reçu : « ${valeur} »).`,
      );
    }
    return String(n);
  }

  if (regle.nature === 'liste_entiers') {
    const nombres = texte
      .split(',')
      .map((n) => (/^\s*\d+\s*$/.test(n) ? Number(n) : NaN));
    if (nombres.some((n) => !(n >= regle.min && n <= regle.max))) {
      throw new BadRequestException(
        `« ${cle} » doit être une liste de nombres entiers entre ${regle.min} et ${regle.max}, séparés par des virgules (reçu : « ${valeur} »).`,
      );
    }
    return [...new Set(nombres)].sort((a, b) => a - b).join(',');
  }

  if (texte.includes(',')) {
    throw new BadRequestException(
      `« ${cle} » : utilisez un point pour les décimales (ex. « 2.75 »), pas une virgule.`,
    );
  }
  const n = /^\d+(\.\d{1,2})?$/.test(texte) ? Number(texte) : NaN;
  if (Number.isNaN(n) || n < 0 || n > 100) {
    throw new BadRequestException(
      `« ${cle} » doit être un pourcentage entre 0 et 100, avec deux décimales au plus (reçu : « ${valeur} »).`,
    );
  }
  return String(n);
}
