import { router } from "expo-router";
import type { Notification } from "@/api/types";

/** Ouvre l'écran dont parle la notification (KYC, groupe). Faux si elle n'en a pas. */
export function ouvrirNotification(n: Notification): boolean {
  if (n.type === "kyc_verifie" || n.type === "kyc_refuse") router.push("/verifier-identite");
  else if (n.groupeId !== null) router.push(`/groupes/${n.groupeId}`);
  else return false;
  return true;
}
