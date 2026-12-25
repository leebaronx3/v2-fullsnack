import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type { Comment as CommentJson, Thread as ThreadJson } from '../../shared/api.ts';
import { currentUser, HttpError, idParam } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { iso, loaded, person, withPerson } from '../lib/serialize.ts';
import { optionalText, parse, text } from '../lib/validate.ts';
import { Comment, db, Project, Thread, type User } from '../models/index.ts';
import { findVisible } from './projects.ts';

const router = Router();

const commentJson = (c: Comment, author: User): CommentJson => ({
  id: c.id,
  text: c.text,
  createdAt: iso(c.timestamp),
  author: person(author),
});
const threadJson = (t: Thread, author: User, comments: CommentJson[]): ThreadJson => ({
  id: t.id,
  topic: t.topic,
  body: t.body,
  createdAt: iso(t.timestamp),
  author: person(author),
  comments,
});

const threadForm = z.object({
  topic: text('Topic', { min: 2, max: 75 }),
  body: optionalText('Details', 1000),
});
const commentForm = z.object({ text: text('Reply', { max: 2000 }) });

router.get('/projects/:id/threads', async (req, res: Response<ThreadJson[]>) => {
  const project = await findVisible(req);
  const threads = await Thread.findAll({
    where: { project_id: project.id },
    include: [withPerson(), { model: Comment, as: 'comments', include: [withPerson()] }],
    order: [
      ['timestamp', 'DESC'],
      ['id', 'DESC'],
      ['comments', 'timestamp', 'ASC'],
      ['comments', 'id', 'ASC'],
    ],
  });
  res.json(
    threads.map((t) =>
      threadJson(
        t,
        loaded(t.user),
        loaded(t.comments).map((c) => commentJson(c, loaded(c.user))),
      ),
    ),
  );
});

router.post('/projects/:id/threads', async (req, res: Response<ThreadJson>) => {
  const user = currentUser(req);
  const project = await findVisible(req);
  const thread = await Thread.create({
    ...parse(threadForm, req.body),
    project_id: project.id,
    user_id: user.id,
  });
  await notify('thread', { actorId: user.id, userId: project.user_id, projectId: project.id });
  res.status(201).json(threadJson(thread, user, []));
});

async function findThread(id: number) {
  const thread = await Thread.findByPk(id, {
    include: [{ model: Project, as: 'project', where: { is_visible: 1 } }],
  });
  if (!thread) throw new HttpError(404, 'This discussion was deleted');
  return { thread, ownerId: loaded(thread.project).user_id };
}

router.post('/threads/:threadId/comments', async (req, res: Response<CommentJson>) => {
  const user = currentUser(req);
  const { thread, ownerId } = await findThread(idParam(req, 'threadId'));
  const form = parse(commentForm, req.body);
  const comment = await Comment.create({ text: form.text, thread_id: thread.id, user_id: user.id });

  const about = { actorId: user.id, projectId: thread.project_id };
  await notify('commentOnThread', { ...about, userId: thread.user_id });
  // One notification is enough when the project owner also opened the discussion.
  if (ownerId !== thread.user_id) await notify('commentOnProject', { ...about, userId: ownerId });

  res.status(201).json(commentJson(comment, user));
});

/** The author can delete their own words, and the project's owner can moderate its discussion. */
function checkCanDelete(req: Request, authorId: number, ownerId: number): void {
  if (![authorId, ownerId].includes(currentUser(req).id)) {
    throw new HttpError(403, 'You can only delete your own messages');
  }
}

router.delete('/threads/:threadId', async (req, res) => {
  const { thread, ownerId } = await findThread(idParam(req, 'threadId'));
  checkCanDelete(req, thread.user_id, ownerId);
  await db.transaction(async (transaction) => {
    await Comment.destroy({ where: { thread_id: thread.id }, transaction });
    await thread.destroy({ transaction });
  });
  res.status(204).end();
});

router.delete('/comments/:commentId', async (req, res) => {
  const comment = await Comment.findByPk(idParam(req, 'commentId'));
  if (!comment) throw new HttpError(404, 'This reply was already deleted');
  const { ownerId } = await findThread(comment.thread_id);
  checkCanDelete(req, comment.user_id, ownerId);
  await comment.destroy();
  res.status(204).end();
});

export default router;
