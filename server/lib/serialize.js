const { col, fn, Op } = require('sequelize');
const {
    Project, ProjectPicture, ProjectStep, Tech, DifficultyLevel, User, Like, Save, Build
} = require('../models');

const AUTHOR = ['id', 'username', 'profile_img'];
const person = user => ({ id: user.id, username: user.username, avatar: user.profile_img });

const cardIncludes = () => [
    { model: ProjectPicture, as: 'pictures', attributes: ['id', 'pic_src'] },
    { model: Tech, as: 'techs', attributes: ['id', 'name'], through: { attributes: [] } },
    { model: DifficultyLevel, as: 'level', attributes: ['id', 'name'] },
    { model: User, as: 'user', attributes: AUTHOR }
];

async function countBy(Model, key, ids, where = {}) {
    const rows = await Model.findAll({
        attributes: [key, [fn('COUNT', col(key)), 'total']],
        where: { ...where, [key]: ids }, group: [key], raw: true
    });
    return new Map(rows.map(r => [r[key], Number(r.total)]));
}

const idsOf = async (Model, key, where) =>
    new Set((await Model.findAll({ attributes: [key], where, raw: true })).map(r => r[key]));

// Loads projects as cards, in the order of the given ids.
async function cards(ids, viewer) {
    if (!ids.length) return [];
    const [rows, likes, builds, steps, liked, saved] = await Promise.all([
        Project.findAll({ where: { id: { [Op.in]: ids } }, include: cardIncludes(), order: [['pictures', 'id', 'ASC']] }),
        countBy(Like, 'liked_project_id', ids),
        countBy(Build, 'project_id', ids),
        countBy(ProjectStep, 'project_id', ids),
        viewer ? idsOf(Like, 'liked_project_id', { user_id: viewer.id, liked_project_id: ids }) : new Set(),
        viewer ? idsOf(Save, 'project_id', { user_id: viewer.id, project_id: ids }) : new Set()
    ]);
    const byId = new Map(rows.map(p => [p.id, {
        id: p.id,
        name: p.name,
        level: { id: p.level.id, name: p.level.name },
        techs: p.techs.map(t => ({ id: t.id, name: t.name })),
        cover: p.pictures[0]?.pic_src || null,
        hasAssets: Boolean(p.assets_src),
        estimatedHours: p.estimated_hours,
        createdAt: p.timestamp,
        author: person(p.user),
        likes: likes.get(p.id) || 0,
        builds: builds.get(p.id) || 0,
        steps: steps.get(p.id) || 0,
        liked: liked.has(p.id),
        saved: saved.has(p.id)
    }]));
    return ids.map(id => byId.get(id)).filter(Boolean);
}

module.exports = { AUTHOR, person, cards, countBy };
