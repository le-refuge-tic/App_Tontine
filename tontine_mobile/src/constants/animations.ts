import { Easing, Keyframe, LinearTransition } from "react-native-reanimated";

/**
 * Animations communes : courtes, décélérées, SANS rebond.
 * Éviter `withSpring` / `springify` avec un petit `damping` : la masse (4) et la
 * raideur (900) par défaut de Reanimated 4 font alors osciller l'élément.
 */
const DOUCE = Easing.out(Easing.cubic);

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
