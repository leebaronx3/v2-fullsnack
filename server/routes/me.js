const router = require('express').Router();
const { Gender, Occupation, Project, Build, BuildStep, ProjectStep, Combo, ComboItem, Save, Notification, NotificationType, User } = require('../models');
const { route } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { accept, storedPath, removeStored } = require('../lib/uploads');
const { cards, countBy, person, AUTHOR } = require('../lib/serialize');
const { TYPES } = require('../lib/notify');
const { account } = require('./auth');

router.use(requireUser);

router.put('/', accept([{ name: 'profileImg', maxCount: 1 }]), route(async (req, res) => {
    const form = new Validator(req.body)
        .text('bio', { label: 'Bio', max: 300 })
        .url('githubUrl', 'GitHub link')
        .text('birthdate', { label: 'Birthdate', max: 10, pattern: /^\d{4}-\d{2}-\d{2}$/, message: 'Enter a full date' })
        .integer('genderId', { label: 'Gender' })
        .integer('occupationId', { label: 'Occupation' });
    const { birthdate, genderId, occupationId } = form.values;
    if (birthdate && !form.errors.birthdate) {
        const time = Date.parse(birthdate);
        if (Number.isNaN(time) || time > Date.now()) form.fail('birthdate', 'Enter a date in the past');
    }
    if (genderId && !form.errors.genderId && !await Gender.findByPk(genderId)) form.fail('genderId', 'Pick one from the list');
    if (occupationId && !form.errors.occupationId && !await Occupation.findByPk(occupationId)) form.fail('occupationId', 'Pick one from the list');
    const values = form.result();

    const image = req.files?.profileImg?.[0];
    const previous = req.user.profile_img;
    await req.user.update({
        bio: values.bio, github_url: values.githubUrl, birthdate, gender_id: genderId, occupation_id: occupationId,
        ...(image && { profile_img: storedPath(image) })
    });
    // The shared placeholder from version 1 stays.
    if (image && previous !== 'files/0userplaceholder.png') await removeStored(previous);
    res.json(account(req.user));
}));

// The combos to offer in "Add to combo", and whether each already holds the project.
router.get('/combos', route(async (req, res) => {
    const combos = await Combo.findAll({
        where: { user_id: req.user.id }, order: [['timestamp', 'DESC']], include: [{ model: ComboItem, as: 'items' }]
    });
    const projectId = Number(req.query.project);
    res.json(combos.map(c => ({ id: c.id, name: c.name, size: c.items.length, has: c.items.some(i => i.project_id === projectId) })));
}));

// Everything on the "My shelf" page.
router.get('/shelf', route(async (req, res) => {
    const userId = req.user.id;
    const [published, saves, builds] = await Promise.all([
        Project.findAll({ attributes: ['id'], where: { user_id: userId, is_visible: 1 }, order: [['timestamp', 'DESC']] }),
        Save.findAll({ where: { user_id: userId }, order: [['timestamp', 'DESC']] }),
        Build.findAll({
            where: { user_id: userId }, order: [['started_at', 'DESC']],
            include: [{ model: Project, as: 'project', attributes: ['id'], where: { is_visible: 1 } }]
        })
    ]);
    const visible = new Set((await Project.findAll({
        attributes: ['id'], where: { id: saves.map(s => s.project_id), is_visible: 1 }
    })).map(p => p.id));
    const projectIds = builds.map(b => b.project_id);
    const [buildCards, totals, done] = await Promise.all([
        cards(projectIds, req.user),
        countBy(ProjectStep, 'project_id', projectIds),
        countBy(BuildStep, 'build_id', builds.map(b => b.id))
    ]);
    const cardById = new Map(buildCards.map(c => [c.id, c]));
    res.json({
        published: await cards(published.map(p => p.id), req.user),
        saved: await cards(saves.map(s => s.project_id).filter(id => visible.has(id)), req.user),
        builds: builds.map(b => ({
            id: b.id, status: b.status, repoUrl: b.repo_url, demoUrl: b.demo_url,
            stepsDone: done.get(b.id) || 0, stepsTotal: totals.get(b.project_id) || 0,
            project: cardById.get(b.project_id)
        }))
    });
}));

const typeName = new Map(Object.entries(TYPES).map(([name, id]) => [id, name]));

router.get('/notifications', route(async (req, res) => {
    const where = { notified_user_id: req.user.id };
    const [rows, unread] = await Promise.all([
        Notification.findAll({
            where, limit: 20, order: [['timestamp', 'DESC'], ['id', 'DESC']],
            include: [
                { model: NotificationType, as: 'type', attributes: ['text'] },
                { model: User, as: 'actor', attributes: AUTHOR },
                { model: Project, as: 'project', attributes: ['id', 'name', 'is_visible'] }
            ]
        }),
        Notification.count({ where: { ...where, is_read: 0 } })
    ]);
    res.json({
        unread,
        items: rows.map(n => ({
            id: n.id, type: typeName.get(n.type_id) || 'other', text: n.type.text, read: Boolean(n.is_read), createdAt: n.timestamp,
            actor: person(n.actor), project: { id: n.project.id, name: n.project.name, available: Boolean(n.project.is_visible) }
        }))
    });
}));

router.post('/notifications/read', route(async (req, res) => {
    await Notification.update({ is_read: 1 }, { where: { notified_user_id: req.user.id, is_read: 0 } });
    res.status(204).end();
}));

module.exports = router;
