const router = require('express').Router();
const { Build, BuildCheer, BuildUpdate, Project } = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { notify } = require('../lib/notify');

router.use(requireUser);

router.put('/:buildId/cheer', route(async (req, res) => {
    const build = await Build.findByPk(idParam(req, 'buildId'), { include: [{ model: Project, as: 'project', where: { is_visible: 1 } }] });
    const isPublic = build && (build.status === 'done' || await BuildUpdate.count({ where: { build_id: build.id } }));
    if (!isPublic) throw new HttpError(404, 'There is no public build here yet');
    if (build.user_id === req.user.id) throw new HttpError(400, 'You can’t cheer for your own build');
    const [, created] = await BuildCheer.findOrCreate({ where: { build_id: build.id, user_id: req.user.id } });
    if (created) await notify('cheer', { actorId: req.user.id, userId: build.user_id, projectId: build.project_id });
    res.status(204).end();
}));

router.delete('/:buildId/cheer', route(async (req, res) => {
    await BuildCheer.destroy({ where: { build_id: idParam(req, 'buildId'), user_id: req.user.id } });
    res.status(204).end();
}));

module.exports = router;
