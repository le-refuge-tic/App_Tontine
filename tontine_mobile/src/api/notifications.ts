import { requete } from "./client";
import type { Notification } from "./types";

/** GET /notifications — notifications du membre. */
export async function listerNotifications(): Promise<Notification[]> {
  return requete<Notification[]>("/notifications");
}

/** PATCH /notifications/:id/lue — marque une notification comme lue. */
export async function marquerLue(id: number): Promise<void> {
  await requete<never>(`/notifications/${id}/lue`, { method: "PATCH" });
}
