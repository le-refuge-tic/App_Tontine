import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { HEURE_RAPPEL_FIN_CYCLE } from "@/constants/app";
import { LIB_CANAL_RAPPELS, LIB_RAPPEL_FIN_CYCLE_TEXTE, LIB_RAPPEL_FIN_CYCLE_TITRE } from "@/constants/libelles";
import { ajouterJoursISO, formaterDateCourte } from "./dates";

/**
 * Rappels « nouveau cycle ? » programmés sur le téléphone (notifications
 * locales) : ils s'affichent à l'heure prévue même hors connexion, sans
 * serveur de push. Le serveur garde aussi sa notification dans l'application.
 */

const CANAL = "rappels";
/** Préfixe des identifiants : sert à retrouver (et annuler) nos rappels. */
export const PREFIXE_RAPPEL_FIN_CYCLE = "rappel-fin-cycle-";

// Notification reçue app ouverte : on l'affiche quand même.
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

let preparation: Promise<boolean> | null = null;

/** Canal Android et autorisation (demandée une seule fois). Vrai si autorisé. */
function preparer(): Promise<boolean> {
  preparation ??= (async () => {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CANAL, {
        name: LIB_CANAL_RAPPELS,
        importance: AndroidImportance.DEFAULT,
      });
    }
    const actuel = await Notifications.getPermissionsAsync();
    if (actuel.granted) return true;
    if (!actuel.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })();
  return preparation;
}

/** Instant du rappel : `delai` jours avant `dateFin`, à HEURE_RAPPEL_FIN_CYCLE (heure du téléphone). */
function instantRappel(dateFin: string, delai: number): Date {
  const [annee, mois, jour] = ajouterJoursISO(dateFin, -delai).split("-").map(Number);
  return new Date(annee!, mois! - 1, jour!, HEURE_RAPPEL_FIN_CYCLE, 0, 0);
}

/**
 * Remplace les rappels programmés : un par délai de `joursRappel` avant
 * `dateFin` (seulement ceux encore à venir). `dateFin` null = tout annuler
 * (pas de cycle en cours, ou cycle suivant déjà lancé).
 */
export async function programmerRappelsFinCycle(dateFin: string | null, joursRappel: number[]): Promise<void> {
  try {
    const existants = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      existants
        .filter((n) => n.identifier.startsWith(PREFIXE_RAPPEL_FIN_CYCLE))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
    if (!dateFin) return;

    const aVenir = joursRappel
      .map((delai) => ({ delai, quand: instantRappel(dateFin, delai) }))
      .filter((r) => r.quand.getTime() > Date.now());
    if (aVenir.length === 0 || !(await preparer())) return;

    for (const { delai, quand } of aVenir) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIXE_RAPPEL_FIN_CYCLE}${delai}`,
        content: {
          title: LIB_RAPPEL_FIN_CYCLE_TITRE,
          body: LIB_RAPPEL_FIN_CYCLE_TEXTE(formaterDateCourte(dateFin)),
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quand, channelId: CANAL },
      });
    }
  } catch (e) {
    // Les rappels sont un confort : un échec ne doit pas gêner l'application.
    if (__DEV__) console.warn("[RAPPELS] Programmation impossible :", e);
  }
}
