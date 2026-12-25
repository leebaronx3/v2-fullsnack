import type { NotificationKind } from '../../shared/api.ts';
import { NOTIFICATION_TYPES, NOTIFY_ONCE } from '../../shared/rules.ts';
import { Notification } from '../models/index.ts';

interface Target {
  actorId: number;
  userId: number;
  projectId: number;
}

/** Called by the server as part of the action itself, so notifications can't be forged from the browser. */
export async function notify(kind: NotificationKind, { actorId, userId, projectId }: Target): Promise<void> {
  if (actorId === userId) return;
  const row = {
    type_id: NOTIFICATION_TYPES[kind].id,
    acted_user_id: actorId,
    notified_user_id: userId,
    project_id: projectId,
  };
  if (NOTIFY_ONCE.has(kind) && (await Notification.findOne({ where: row }))) return;
  await Notification.create(row);
}
