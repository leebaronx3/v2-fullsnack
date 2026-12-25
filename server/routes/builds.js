const router = require('express').Router();
const { db, Build, BuildCheer, BuildStep, BuildUpdate, Project, ProjectStep, User } = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { AUTHOR, cards, countBy, person } = require('../lib/serialize');
const { notify } = require('../lib/notify');
const { buildFor } = require('../lib/builds');
const { findVisible } = require('./projects');

const withUser = () => ({ model: User, as: 'user', attributes: AUTHOR, where: { is_active: 1 } });

async function publicBuilds(rows) {
    const ids = rows.map(b => b.id);
    const [cheers, updates] = await Promise.all([countBy(BuildCheer, 'build_id', ids), countBy(BuildUpdate, 'build_id', ids)]);
    return rows.map(b => ({
        id: b.id, status: b.status, user: person(b.user), repoUrl: b.repo_url, demoUrl: b.demo_url, note: b.note,
        startedAt: b.started_at, finishedAt: b.finished_at, cheers: cheers.get(b.id) || 0, updates: updates.get(b.id) || 0
    }));
}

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
        include: [withUser(), { model: Project, as: 'project', attributes: ['id', 'name'], where: { is_visible: 1 } }]
    });
    const builds = await publicBuilds(rows);
    res.json(builds.map((b, i) => ({ ...b, project: { id: rows[i].project.id, name: rows[i].project.name } })));
}));

router.get('/:id/builds', route(async (req, res) => {
    const project = await findVisible(req);
    const rows = await Build.findAll({ where: { project_id: project.id }, order: [['finished_at', 'DESC'], ['id', 'DESC']], include: [withUser()] });
    const builds = await publicBuilds(rows);
    res.json({
        building: builds.filter(b => b.status !== 'done').length,
        finished: builds.filter(b => b.status === 'done').slice(0, 50),
        // Someone who only pressed "Start" has not chosen to show anything yet.
        inProgress: builds.filter(b => b.status !== 'done' && b.updates > 0).slice(0, 20)
    });
}));

// The page of one person's build. Public once it is finished or has a journal update.
router.get('/:id/builds/:username', route(async (req, res) => {
    const project = await findVisible(req);
    const user = await User.findOne({ where: { username: req.params.username, is_active: 1 } });
    const build = user && await Build.findOne({
        where: { project_id: project.id, user_id: user.id },
        include: [withUser(), { model: BuildStep, as: 'doneSteps' }, { model: BuildUpdate, as: 'updates' }],
        order: [['updates', 'timestamp', 'DESC'], ['updates', 'id', 'DESC']]
    });
    const mine = Boolean(req.user && user && req.user.id === user.id);
    if (!build || !(mine || build.status === 'done' || build.updates.length)) {
        throw new HttpError(404, 'There is no public build here yet');
    }
    const [[card], [summary], steps, cheer] = await Promise.all([
        cards([project.id], req.user),
        publicBuilds([build]),
        ProjectStep.findAll({ where: { project_id: project.id }, order: ['position', 'id'] }),
        req.user && BuildCheer.findOne({ where: { build_id: build.id, user_id: req.user.id } })
    ]);
    const done = new Set(build.doneSteps.map(s => s.step_id));
    res.json({
        ...summary, mine, cheered: Boolean(cheer), project: card,
        steps: steps.map(s => ({ id: s.id, title: s.title, done: done.has(s.id) })),
        updates: build.updates.map(u => ({ id: u.id, text: u.text, createdAt: u.timestamp }))
    });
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
        for (const Model of [BuildStep, BuildUpdate, BuildCheer]) await Model.destroy({ where: { build_id: build.id }, transaction });
        await build.destroy({ transaction });
    });
    res.status(204).end();
}));

router.post('/:id/build/updates', requireUser, route(async (req, res) => {
    const { build } = await myBuild(req);
    const { text } = new Validator(req.body).text('text', { label: 'Update', min: 1, max: 1000 }).result();
    const update = await BuildUpdate.create({ build_id: build.id, text });
    res.status(201).json({ id: update.id, text: update.text, createdAt: update.timestamp });
}));

router.delete('/:id/build/updates/:updateId', requireUser, route(async (req, res) => {
    const { build } = await myBuild(req);
    await BuildUpdate.destroy({ where: { id: idParam(req, 'updateId'), build_id: build.id } });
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
