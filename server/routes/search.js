const router = require('express').Router();
const { Op } = require('sequelize');
const { Combo, Project, Tech, User } = require('../models');
const { route } = require('../lib/http');
const { contains } = require('../lib/query');
const { AUTHOR, person } = require('../lib/serialize');

// Quick search over everything that has a page of its own.
router.get('/', route(async (req, res) => {
    const text = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    if (!text) return res.json({ projects: [], people: [], techs: [], combos: [] });
    const find = (Model, column, attributes, extra = {}) => Model.findAll({
        attributes, where: { [Op.and]: [contains(column, text), extra] }, order: [[attributes[1], 'ASC']], limit: 5
    });
    const [projects, people, techs, combos] = await Promise.all([
        find(Project, 'name', ['id', 'name'], { is_visible: 1 }),
        find(User, 'username', AUTHOR, { is_active: 1 }),
        find(Tech, 'name', ['id', 'name']),
        find(Combo, 'name', ['id', 'name'])
    ]);
    res.json({ projects, people: people.map(person), techs, combos });
}));

module.exports = router;
