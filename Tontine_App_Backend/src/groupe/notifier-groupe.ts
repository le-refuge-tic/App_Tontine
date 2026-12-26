import { Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TypeNotification } from '../common/enums';
import { Notification } from '../notification/entities/notification.entity';

export interface NotificationAEnvoyer {
  membreId: number;
  type: TypeNotification;
  message: string;
}

const logger = new Logger('NotificationsGroupe');

/**
 * Notifications liées à un groupe : l'app l'ouvre au toucher. Dans un point de
 * sauvegarde : un échec ici n'annule jamais l'action en cours (ni l'argent).
 */
export async function notifierGroupe(
  manager: EntityManager,
  groupeId: number,
  notifications: NotificationAEnvoyer[],
): Promise<void> {
  if (notifications.length === 0) return;
  try {
    await manager.transaction((m) =>
      m.getRepository(Notification).insert(
        notifications.map(({ membreId, type, message }) => ({
          membre: { id: membreId },
          type,
          message,
          groupeId,
        })),
      ),
    );
  } catch (err: unknown) {
    logger.warn(`Notifications de groupe impossibles : ${String(err)}`);
  }
}
