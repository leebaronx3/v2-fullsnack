const router = require('express').Router();
const { db, Build, BuildStep, Project, ProjectStep, User } = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { AUTHOR, person } = require('../lib/serialize');
const { notify } = require('../lib/notify');
const { buildFor } = require('../lib/builds');
const { findVisible } = require('./projects');

const publicBuild = b => ({
    id: b.id, user: person(b.user), repoUrl: b.repo_url, demoUrl: b.demo_url, note: b.note, finishedAt: b.finished_at
});

async function myBuild(req) {
    const project = await findVisible(req);
    const build = await Build.findOne({ where: { user_id: req.user.id, project_id: project.id } });
    if (!build) throw new HttpError(404, 'You have not started building this project');
    return { project, build };
}

// Finished builds from everyone, for the home page.
router.get('/builds/recent', route(async (req, res) => {
    const rows = await Build.findAll({
        where: { status: 'done' }, limit: 6, order: [['finished_at', 'DESC']],
        include: [
            { model: User, as: 'user', attributes: AUTHOR },
            { model: Project, as: 'project', attributes: ['id', 'name'], where: { is_visible: 1 } }
        ]
    });
    res.json(rows.map(b => ({ ...publicBuild(b), project: { id: b.project.id, name: b.project.name } })));
}));

router.get('/:id/builds', route(async (req, res) => {
    const project = await findVisible(req);
    const [building, rows] = await Promise.all([
        Build.count({ where: { project_id: project.id, status: 'building' } }),
        Build.findAll({
            where: { project_id: project.id, status: 'done' }, limit: 50, order: [['finished_at', 'DESC']],
            include: [{ model: User, as: 'user', attributes: AUTHOR }]
        })
    ]);
    res.json({ building, finished: rows.map(publicBuild) });
}));

router.post('/:id/build', requireUser, route(async (req, res) => {
    const project = await findVisible(req);
    const [, created] = await Build.findOrCreate({ where: { user_id: req.user.id, project_id: project.id } });
    if (created) await notify('buildStarted', { actorId: req.user.id, userId: project.user_id, projectId: project.id });
    res.status(created ? 201 : 200).json(await buildFor(req.user.id, project.id));
}));

// Finishing a build, or changing the links on one that is already finished.
router.put('/:id/build', requireUser, route(async (req, res) => {
    const { project, build } = await myBuild(req);
    const finishing = req.body?.status === 'done';
    const form = new Validator(req.body)
        .url('repoUrl', 'Code link')
        .url('demoUrl', 'Live link')
        .text('note', { label: 'Note', max: 300 });
    if (finishing && !form.values.repoUrl && !form.values.demoUrl) form.fail('repoUrl', 'Add a link to the code or to the live version');
    const values = form.result();
    await build.update({
        status: finishing ? 'done' : 'building',
        repo_url: values.repoUrl, demo_url: values.demoUrl, note: values.note,
        finished_at: finishing ? build.finished_at || new Date() : null
    });
    if (finishing) await notify('buildFinished', { actorId: req.user.id, userId: project.user_id, projectId: project.id });
    res.json(await buildFor(req.user.id, project.id));
}));

router.delete('/:id/build', requireUser, route(async (req, res) => {
    const { build } = await myBuild(req);
    await db.transaction(async transaction => {
        await BuildStep.destroy({ where: { build_id: build.id }, transaction });
        await build.destroy({ transaction });
    });
    res.status(204).end();
}));

async function buildAndStep(req) {
    const { project, build } = await myBuild(req);
    const step = await ProjectStep.findOne({ where: { id: idParam(req, 'stepId'), project_id: project.id } });
    if (!step) throw new HttpError(404, 'This step is not part of the project anymore');
    return { build_id: build.id, step_id: step.id };
}

router.put('/:id/build/steps/:stepId', requireUser, route(async (req, res) => {
    await BuildStep.findOrCreate({ where: await buildAndStep(req) });
    res.status(204).end();
}));

router.delete('/:id/build/steps/:stepId', requireUser, route(async (req, res) => {
    await BuildStep.destroy({ where: await buildAndStep(req) });
    res.status(204).end();
}));

module.exports = router;
