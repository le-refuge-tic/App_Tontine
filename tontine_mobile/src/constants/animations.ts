import { Easing, FadeInDown, FadeOut, Keyframe, LinearTransition } from "react-native-reanimated";

/**
 * Animations communes : courtes, décélérées, SANS rebond.
 * Éviter `withSpring` / `springify` avec un petit `damping` : la masse (4) et la
 * raideur (900) par défaut de Reanimated 4 font alors osciller l'élément.
 */
const DOUCE = Easing.out(Easing.cubic);

/**
 * Entrée d'un bloc de page : il glisse à sa place, chaque bloc juste après le
 * précédent (`rang` 0, 1, 2…). Écran complet en 400 ms au plus, même avec une
 * longue liste.
 */
export const entreeBloc = (rang = 0) => FadeInDown.duration(240).delay(Math.min(rang, 4) * 40);
/** Bloc qui s'en va (récapitulatif de Cotiser vidé). */
export const SORTIE_BLOC = FadeOut.duration(140);
/** Les blocs du dessous glissent à leur nouvelle place au lieu de sauter. */
export const DEPLACEMENT_BLOC = LinearTransition.duration(200).easing(DOUCE);

/** Coche d'un jour ou d'une case : elle grandit. */
export const ENTREE_COCHE = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.4 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: DOUCE },
}).duration(150);

/** Barre de progression : avance jusqu'à sa nouvelle valeur. */
export const AVANCEE_BARRE = { duration: 300, easing: DOUCE };

/** Opération réussie : le rond, puis la coche. Le montant, lui, ne bouge pas (Pédro, 27/12). */
export const APPARITION_SUCCES = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.85 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: DOUCE },
}).duration(260);
export const COCHE_SUCCES = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.4 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: DOUCE },
})
  .duration(200)
  .delay(140);

/** Petit message en haut de l'écran : fondu et court glissement vers le bas. */
export const ENTREE_MESSAGE = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: -14 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: DOUCE },
}).duration(280);

/** Disparition du message : fondu et léger retour vers le haut. */
export const SORTIE_MESSAGE = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: -8 }], easing: DOUCE },
}).duration(200);

/** Les messages restants glissent à leur nouvelle place au lieu de sauter. */
export const DEPLACEMENT_MESSAGE = LinearTransition.duration(220).easing(DOUCE);

/** Point du code de retrait qui se remplit ou se vide (`withTiming`). */
export const POINT_CODE = { duration: 140, easing: DOUCE };
/** Changement de consigne au-dessus du code (choisir → confirmer) : fondu. */
export const DUREE_CONSIGNE_CODE = 240;
/** Pause après le dernier chiffre (ms) : laisse voir le dernier point se remplir. */
export const PAUSE_CODE_COMPLET_MS = 350;

/** « Mon score » : la barre avance jusqu'au score du membre. */
export const AVANCEE_SCORE = { duration: 900, easing: DOUCE };
/**
 * Ciel de la carte du score (accueil) : étoiles filantes, en ms depuis le début
 * du tour. `haut` : hauteur de départ, en part de la carte.
 */
export const CIEL_TOUR = 7000;
export const ETOILES_FILANTES = [
  { debut: 400, duree: 1500, haut: -0.35, taille: 9 },
  { debut: 1500, duree: 1900, haut: 0.15, taille: 7 },
  { debut: 2900, duree: 1400, haut: -0.7, taille: 8 },
  { debut: 4000, duree: 1800, haut: -0.1, taille: 10 },
  { debut: 4700, duree: 1500, haut: -0.55, taille: 6 },
] as const;
/** Nouveau niveau : le badge apparaît en grandissant, sans dépasser sa taille. */
export const ENTREE_BADGE_NIVEAU = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.4 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: DOUCE },
}).duration(600);

/** Enfoncement d'un bouton ou d'une carte au toucher (`withTiming`). */
export const PRESSION = { duration: 110, easing: DOUCE };
/** Retour à la taille normale au relâcher. */
export const RELACHEMENT = { duration: 180, easing: DOUCE };

/**
 * Reflet de verre sur l'accueil (ms depuis le début du tour) : zone du solde,
 * puis « Cotiser », puis « Retirer », puis une pause jusqu'à la fin du tour.
 */
export const REFLET_SOLDE = { debut: 600, duree: 1300 };
export const REFLET_COTISER = { debut: 1900, duree: 900 };
export const REFLET_RETIRER = { debut: 2800, duree: 900 };
/** Durée du tour complet, pause comprise (1,5 s). */
export const REFLET_TOUR = 5200;
