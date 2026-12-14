import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { lirePreference } from "./preferencesAffichage";

// Enveloppes autour d'expo-haptics. Les erreurs sont ignorées (haptics parfois
// indisponible, notamment sur émulateur).
//
// Android : on utilise les retours haptiques du système
// (`performAndroidHapticsAsync`), courts et nets, qui respectent le réglage
// « vibration au toucher » du téléphone. Les « notifications » d'expo-haptics
// sont, sur Android, des motifs de vibreur à 2 ou 3 coups (succès : 40 ms,
// pause, 40 ms), ressentis comme une double vibration.
//
// Anti-rafale : une seule vibration par geste. Une vibration demandée moins de
// `FENETRE_ANTI_RAFALE_MS` après la précédente est ignorée (ex : le bouton et
// l'écran qui vibrent pour la même erreur).

const FENETRE_ANTI_RAFALE_MS = 150;
const EST_ANDROID = Platform.OS === "android";

let dernierInstant = 0;

/** Instant (ms) de la dernière vibration jouée (0 si aucune). */
export function instantDernierHaptic(): number {
  return dernierInstant;
}

/** Vrai si la vibration peut être jouée (réglage du membre, anti-rafale) ; mémorise alors l'instant. */
function autoriser(): boolean {
  if (!lirePreference("vibrations")) return false;
  const maintenant = Date.now();
  if (maintenant - dernierInstant < FENETRE_ANTI_RAFALE_MS) return false;
  dernierInstant = maintenant;
  return true;
}

function ignorer(): void {}

/**
 * Joue `android` sur Android, sinon `ios`. Si le téléphone Android est trop
 * ancien pour ce retour (ex : Confirm et Reject demandent Android 11), on
 * retombe sur un simple coup de vibreur léger.
 */
function jouer(android: Haptics.AndroidHaptics, ios: () => Promise<void>): void {
  if (!autoriser()) return;
  if (EST_ANDROID) {
    Haptics.performAndroidHapticsAsync(android).catch(() =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignorer),
    );
  } else {
    ios().catch(ignorer);
  }
}

/**
 * Exécute l'action d'un bouton puis vibre légèrement, sauf si l'action a déjà
 * vibré (erreur de saisie, succès…) : une seule vibration par appui.
 * Appelé au relâcher (`onPress`) et non au toucher, pour ne pas vibrer quand
 * le doigt touche une carte en faisant défiler la page.
 */
export function avecHapticLeger(action: () => void): void {
  const avant = dernierInstant;
  action();
  if (dernierInstant === avant) hapticLeger();
}

/** Appui sur un bouton ou une carte. */
export function hapticLeger(): void {
  jouer(Haptics.AndroidHaptics.Virtual_Key, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}
export function hapticMoyen(): void {
  jouer(Haptics.AndroidHaptics.Long_Press, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}
/** Changement de choix (onglet, puce, chiffre du code…). */
export function hapticSelection(): void {
  jouer(Haptics.AndroidHaptics.Clock_Tick, () => Haptics.selectionAsync());
}
export function hapticSucces(): void {
  jouer(Haptics.AndroidHaptics.Confirm, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
export function hapticErreur(): void {
  jouer(Haptics.AndroidHaptics.Reject, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
export function hapticAvertissement(): void {
  jouer(Haptics.AndroidHaptics.Reject, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}
