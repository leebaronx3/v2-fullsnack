import { Router } from 'express';
import { currentUser, HttpError, idParam } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { Build, BuildCheer, BuildUpdate, Project } from '../models/index.ts';

const router = Router();

router.put('/:buildId/cheer', async (req, res) => {
  const user = currentUser(req);
  const build = await Build.findByPk(idParam(req, 'buildId'), {
    include: [{ model: Project, as: 'project', where: { is_visible: 1 } }],
  });
  const isPublic =
    build && (build.status === 'done' || (await BuildUpdate.count({ where: { build_id: build.id } })) > 0);
  if (!isPublic) throw new HttpError(404, 'There is no public build here yet');
  if (build.user_id === user.id) throw new HttpError(400, 'You can’t cheer for your own build');
  const [, created] = await BuildCheer.findOrCreate({ where: { build_id: build.id, user_id: user.id } });
  if (created)
    await notify('cheer', { actorId: user.id, userId: build.user_id, projectId: build.project_id });
  res.status(204).end();
});

router.delete('/:buildId/cheer', async (req, res) => {
  await BuildCheer.destroy({ where: { build_id: idParam(req, 'buildId'), user_id: currentUser(req).id } });
  res.status(204).end();
});

export default router;
