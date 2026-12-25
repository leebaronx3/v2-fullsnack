const path = require('path');
const router = require('express').Router();
const { col, fn, literal, where, Op } = require('sequelize');
const {
    db, Project, ProjectPicture, ProjectStep, ProjectTech, Tech, DifficultyLevel, Like, Save, BuildStep
} = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { FILES_DIR, accept, storedPath, removeStored } = require('../lib/uploads');
const { cards } = require('../lib/serialize');
const { notify } = require('../lib/notify');
const { buildFor } = require('../lib/builds');
const { contains } = require('../lib/query');

const PAGE_SIZE = 12;
const MAX_PICTURES = 10;
const MAX_STEPS = 20;

const idList = value => String(value || '').split(',').map(Number).filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 30);

async function filtersFrom(query) {
    const and = [];
    const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100).toLowerCase() : '';
    if (search) and.push({ [Op.or]: [contains('projects.name', search), contains('projects.description', search)] });
    const levels = idList(query.levels);
    if (levels.length) and.push({ difficulty_level_id: levels });
    if (query.assets === '1') and.push({ assets_src: { [Op.gt]: '' } });

    // Projects that use every selected technology.
    const techs = [...new Set(idList(query.techs))];
    if (techs.length) {
        const rows = await ProjectTech.findAll({
            attributes: ['project_id'], where: { tech_id: techs }, group: ['project_id'],
            having: where(fn('COUNT', col('tech_id')), techs.length), raw: true
        });
        and.push({ id: rows.map(r => r.project_id) });
    }
    return { is_visible: 1, [Op.and]: and };
}

const ORDERS = {
    newest: [['timestamp', 'DESC'], ['id', 'DESC']],
    likes: [[literal('(SELECT COUNT(*) FROM users_liked_projects l WHERE l.liked_project_id = projects.id)'), 'DESC'], ['id', 'DESC']],
    builds: [[literal('(SELECT COUNT(*) FROM builds b WHERE b.project_id = projects.id)'), 'DESC'], ['id', 'DESC']],
    quickest: [[literal('CASE WHEN projects.estimated_hours IS NULL THEN 1 ELSE 0 END'), 'ASC'], ['estimated_hours', 'ASC'], ['id', 'DESC']]
};

async function findVisible(req) {
    const project = await Project.findOne({ where: { id: idParam(req, 'id'), is_visible: 1 } });
    if (!project) throw new HttpError(404, 'This project does not exist, or was taken down');
    return project;
}

async function findOwned(req) {
    const project = await findVisible(req);
    if (project.user_id !== req.user.id) throw new HttpError(403, 'Only the person who published this project can change it');
    return project;
}

async function details(project, viewer) {
    const [[card], pictures, steps, myBuild] = await Promise.all([
        cards([project.id], viewer),
        ProjectPicture.findAll({ where: { project_id: project.id }, order: ['id'] }),
        ProjectStep.findAll({ where: { project_id: project.id }, order: ['position', 'id'] }),
        viewer ? buildFor(viewer.id, project.id) : null
    ]);
    return {
        ...card,
        description: project.description,
        githubUrl: project.github_url,
        assetsName: project.assets_src ? path.basename(project.assets_src).replace(/^\w+?_/, '') : null,
        pictures: pictures.map(p => ({ id: p.id, src: p.pic_src })),
        steps: steps.map(s => ({ id: s.id, title: s.title })),
        myBuild
    };
}

router.get('/', route(async (req, res) => {
    const filters = await filtersFrom(req.query);
    const page = Math.min(Math.max(Math.trunc(Number(req.query.page)) || 1, 1), 10000);
    const [total, rows] = await Promise.all([
        Project.count({ where: filters }),
        Project.findAll({
            attributes: ['id'], where: filters, order: Object.hasOwn(ORDERS, req.query.sort) ? ORDERS[req.query.sort] : ORDERS.newest,
            limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE
        })
    ]);
    res.json({ total, page, pages: Math.ceil(total / PAGE_SIZE), items: await cards(rows.map(r => r.id), req.user) });
}));

router.get('/random', route(async (req, res) => {
    const filters = await filtersFrom(req.query);
    const total = await Project.count({ where: filters });
    if (!total) throw new HttpError(404, 'No project matches these filters');
    const row = await Project.findOne({
        attributes: ['id'], where: filters, order: ['id'], offset: Math.floor(Math.random() * total)
    });
    res.json({ id: row.id });
}));

router.get('/:id', route(async (req, res) => res.json(await details(await findVisible(req), req.user))));

// Projects that share the most technologies with this one.
router.get('/:id/similar', route(async (req, res) => {
    const project = await findVisible(req);
    const techs = await ProjectTech.findAll({ where: { project_id: project.id }, raw: true });
    const rows = await ProjectTech.findAll({
        attributes: ['project_id', [fn('COUNT', col('tech_id')), 'shared']],
        where: { tech_id: techs.map(t => t.tech_id), project_id: { [Op.ne]: project.id } },
        group: ['project_id'], order: [[literal('shared'), 'DESC'], ['project_id', 'DESC']], limit: 20, raw: true
    });
    const visible = new Set((await Project.findAll({
        attributes: ['id'], where: { id: rows.map(r => r.project_id), is_visible: 1 }, raw: true
    })).map(p => p.id));
    res.json(await cards(rows.map(r => r.project_id).filter(id => visible.has(id)).slice(0, 5), req.user));
}));

router.get('/:id/assets', route(async (req, res) => {
    const project = await findVisible(req);
    if (!project.assets_src) throw new HttpError(404, 'This project has no assets file');
    const ext = path.extname(project.assets_src);
    const name = `${project.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'project'} assets${ext}`;
    res.download(path.join(FILES_DIR, path.basename(project.assets_src)), name, err => {
        if (err && !res.headersSent) res.status(404).json({ message: 'The assets file is missing' });
    });
}));

const projectFiles = accept([{ name: 'pictures', maxCount: MAX_PICTURES }, { name: 'assets', maxCount: 1 }]);

function parseList(raw) {
    try {
        const value = JSON.parse(raw || '[]');
        return Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

async function readForm(req, currentPictures = []) {
    const form = new Validator(req.body)
        .text('name', { label: 'Name', min: 2, max: 30 })
        .text('description', { label: 'Description', max: 2000 })
        .url('githubUrl', 'GitHub link')
        .integer('levelId', { label: 'Level', required: true })
        .integer('estimatedHours', { label: 'Hours', max: 1000 });

    const { levelId } = form.values;
    if (levelId && !form.errors.levelId && !await DifficultyLevel.findByPk(levelId)) form.fail('levelId', 'Pick a level from the list');

    const techIds = [...new Set((parseList(req.body.techIds) || []).filter(Number.isSafeInteger))];
    if (!techIds.length) form.fail('techIds', 'Pick at least one technology');
    else if (await Tech.count({ where: { id: techIds } }) !== techIds.length) form.fail('techIds', 'Pick technologies from the list');

    const steps = (parseList(req.body.steps) || [])
        .map(s => ({ id: Number.isSafeInteger(s?.id) ? s.id : null, title: String(s?.title ?? '').trim() }))
        .filter(s => s.title);
    if (steps.length > MAX_STEPS) form.fail('steps', `A project can have up to ${MAX_STEPS} steps`);
    else if (steps.some(s => s.title.length > 120)) form.fail('steps', 'Each step can be up to 120 characters');

    const removeIds = new Set(parseList(req.body.removePictures) || []);
    const removed = currentPictures.filter(p => removeIds.has(p.id));
    const added = req.files?.pictures || [];
    if (currentPictures.length - removed.length + added.length > MAX_PICTURES) form.fail('pictures', `A project can have up to ${MAX_PICTURES} pictures`);

    const values = form.result();
    return {
        techIds, steps, removed, added,
        assets: req.files?.assets?.[0],
        removeAssets: req.body.removeAssets === 'true',
        fields: {
            name: values.name, description: values.description, github_url: values.githubUrl,
            difficulty_level_id: values.levelId, estimated_hours: values.estimatedHours
        }
    };
}

async function saveParts(projectId, { techIds, steps, removed, added }, transaction) {
    await ProjectTech.destroy({ where: { project_id: projectId }, transaction });
    await ProjectTech.bulkCreate(techIds.map(tech_id => ({ tech_id, project_id: projectId })), { transaction });

    await ProjectPicture.destroy({ where: { id: removed.map(p => p.id) }, transaction });
    await ProjectPicture.bulkCreate(added.map(f => ({ project_id: projectId, pic_src: storedPath(f) })), { transaction });

    // Steps keep their id when edited or reordered, so people who are mid-build don't lose their ticks.
    const existing = new Map((await ProjectStep.findAll({ where: { project_id: projectId }, transaction })).map(s => [s.id, s]));
    for (const [position, step] of steps.entries()) {
        const current = existing.get(step.id);
        if (current) {
            await current.update({ title: step.title, position }, { transaction });
            existing.delete(step.id);
        } else {
            await ProjectStep.create({ project_id: projectId, title: step.title, position }, { transaction });
        }
    }
    const gone = [...existing.keys()];
    await BuildStep.destroy({ where: { step_id: gone }, transaction });
    await ProjectStep.destroy({ where: { id: gone }, transaction });
}

router.post('/', requireUser, projectFiles, route(async (req, res) => {
    const form = await readForm(req);
    const project = await db.transaction(async transaction => {
        const created = await Project.create({
            ...form.fields, user_id: req.user.id, assets_src: form.assets ? storedPath(form.assets) : null
        }, { transaction });
        await saveParts(created.id, form, transaction);
        return created;
    });
    res.status(201).json({ id: project.id });
}));

router.put('/:id', requireUser, projectFiles, route(async (req, res) => {
    const project = await findOwned(req);
    const pictures = await ProjectPicture.findAll({ where: { project_id: project.id } });
    const form = await readForm(req, pictures);
    const oldAssets = project.assets_src;
    const assetsChange = form.assets ? { assets_src: storedPath(form.assets) } : form.removeAssets ? { assets_src: null } : {};
    await db.transaction(async transaction => {
        await project.update({ ...form.fields, ...assetsChange }, { transaction });
        await saveParts(project.id, form, transaction);
    });
    // Files go last: if the save fails, nothing has been lost.
    await Promise.all(form.removed.map(p => removeStored(p.pic_src)));
    if ('assets_src' in assetsChange) await removeStored(oldAssets);
    res.json({ id: project.id });
}));

// Hides the project. Its data stays in the database, like in version 1.
router.delete('/:id', requireUser, route(async (req, res) => {
    const project = await findOwned(req);
    await project.update({ is_visible: 0 });
    res.status(204).end();
}));

function toggle(name, Model, key, onAdd) {
    router.put(`/:id/${name}`, requireUser, route(async (req, res) => {
        const project = await findVisible(req);
        const [, created] = await Model.findOrCreate({ where: { user_id: req.user.id, [key]: project.id } });
        if (created && onAdd) await onAdd(req, project);
        res.status(204).end();
    }));
    router.delete(`/:id/${name}`, requireUser, route(async (req, res) => {
        await Model.destroy({ where: { user_id: req.user.id, [key]: idParam(req, 'id') } });
        res.status(204).end();
    }));
}
toggle('like', Like, 'liked_project_id', (req, project) =>
    notify('like', { actorId: req.user.id, userId: project.user_id, projectId: project.id }));
toggle('save', Save, 'project_id');

module.exports = router;
module.exports.findVisible = findVisible;
