import type { NotificationKind } from '../../shared/api.ts';
import { Notification } from '../models/index.ts';

export const NOTIFICATION_TYPES: Record<NotificationKind, { id: number; text: string }> = {
  thread: { id: 1, text: 'started a discussion on your project' },
  like: { id: 2, text: 'liked your project' },
  commentOnProject: { id: 3, text: 'replied in a discussion on your project' },
  commentOnThread: { id: 4, text: 'replied to your discussion' },
  buildStarted: { id: 5, text: 'started building your project' },
  buildFinished: { id: 6, text: 'finished building your project' },
  cheer: { id: 7, text: 'cheered for your build' },
};

// Liking, unliking and liking again should not pile up.
const ONCE = new Set<NotificationKind>(['like', 'buildStarted', 'buildFinished', 'cheer']);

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
  if (ONCE.has(kind) && (await Notification.findOne({ where: row }))) return;
  await Notification.create(row);
}
