const router = require('express').Router();
const { db, Build, Combo, ComboItem, Project, User } = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { AUTHOR, cards, person } = require('../lib/serialize');

const MAX_PROJECTS = 12;
const includes = () => [{ model: User, as: 'user', attributes: AUTHOR }, { model: ComboItem, as: 'items' }];

// Turns combos into JSON with one lookup for all their projects.
async function comboJson(combos, viewer) {
    const byId = new Map((await cards([...new Set(combos.flatMap(c => c.items.map(i => i.project_id)))], viewer)).map(p => [p.id, p]));
    const visible = new Set((await Project.findAll({ attributes: ['id'], where: { id: [...byId.keys()], is_visible: 1 }, raw: true })).map(p => p.id));
    const finished = viewer
        ? new Set((await Build.findAll({ attributes: ['project_id'], where: { user_id: viewer.id, status: 'done' }, raw: true })).map(b => b.project_id))
        : new Set();
    return combos.map(c => {
        const projects = [...c.items].sort((a, b) => a.position - b.position)
            .filter(i => visible.has(i.project_id))
            .map(i => ({ ...byId.get(i.project_id), finished: finished.has(i.project_id) }));
        return { id: c.id, name: c.name, description: c.description, author: person(c.user), projects };
    });
}

async function findCombo(req) {
    const combo = await Combo.findByPk(idParam(req, 'id'), { include: includes() });
    if (!combo) throw new HttpError(404, 'This combo does not exist, or was deleted');
    return combo;
}

async function findOwned(req) {
    const combo = await findCombo(req);
    if (combo.user_id !== req.user.id) throw new HttpError(403, 'Only the person who made this combo can change it');
    return combo;
}

const readForm = req => new Validator(req.body)
    .text('name', { label: 'Name', min: 2, max: 40 })
    .text('description', { label: 'Description', max: 300 })
    .result();

router.get('/', route(async (req, res) => {
    const combos = await Combo.findAll({ include: includes(), order: [['timestamp', 'DESC'], ['id', 'DESC']], limit: 60 });
    // An empty combo is only useful to the person still filling it.
    res.json((await comboJson(combos, req.user)).filter(c => c.projects.length || c.author.id === req.user?.id));
}));

router.get('/:id', route(async (req, res) => res.json((await comboJson([await findCombo(req)], req.user))[0])));

router.post('/', requireUser, route(async (req, res) => {
    const combo = await Combo.create({ ...readForm(req), user_id: req.user.id });
    res.status(201).json({ id: combo.id });
}));

// Saves the name, the description and the order. Projects left out of the list are removed from the combo.
router.put('/:id', requireUser, route(async (req, res) => {
    const combo = await findOwned(req);
    const values = readForm(req);
    const wanted = Array.isArray(req.body.projectIds) ? [...new Set(req.body.projectIds)] : [];
    const current = new Set(combo.items.map(i => i.project_id));
    const projectIds = wanted.filter(id => current.has(id));
    await db.transaction(async transaction => {
        await combo.update(values, { transaction });
        await ComboItem.destroy({ where: { combo_id: combo.id }, transaction });
        await ComboItem.bulkCreate(projectIds.map((project_id, position) => ({ combo_id: combo.id, project_id, position })), { transaction });
    });
    res.status(204).end();
}));

router.delete('/:id', requireUser, route(async (req, res) => {
    const combo = await findOwned(req);
    await db.transaction(async transaction => {
        await ComboItem.destroy({ where: { combo_id: combo.id }, transaction });
        await combo.destroy({ transaction });
    });
    res.status(204).end();
}));

router.put('/:id/projects/:projectId', requireUser, route(async (req, res) => {
    const combo = await findOwned(req);
    const project = await Project.findOne({ where: { id: idParam(req, 'projectId'), is_visible: 1 } });
    if (!project) throw new HttpError(404, 'This project does not exist, or was taken down');
    if (!combo.items.some(i => i.project_id === project.id)) {
        if (combo.items.length >= MAX_PROJECTS) throw new HttpError(400, `A combo can have up to ${MAX_PROJECTS} projects`);
        const position = Math.max(-1, ...combo.items.map(i => i.position)) + 1;
        await ComboItem.findOrCreate({ where: { combo_id: combo.id, project_id: project.id }, defaults: { position } });
    }
    res.status(204).end();
}));

router.delete('/:id/projects/:projectId', requireUser, route(async (req, res) => {
    const combo = await findOwned(req);
    await ComboItem.destroy({ where: { combo_id: combo.id, project_id: idParam(req, 'projectId') } });
    res.status(204).end();
}));

module.exports = router;
