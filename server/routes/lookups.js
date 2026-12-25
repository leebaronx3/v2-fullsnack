const router = require('express').Router();
const { Gender, Occupation, DifficultyLevel, Tech } = require('../models');
const { route } = require('../lib/http');

router.get('/', route(async (req, res) => {
    const list = (Model, order) => Model.findAll({ attributes: ['id', 'name'], order: [order], raw: true });
    const [genders, occupations, levels, techs] = await Promise.all([
        list(Gender, 'id'), list(Occupation, 'id'), list(DifficultyLevel, 'id'), list(Tech, 'name')
    ]);
    res.json({ genders, occupations, levels, techs });
}));

module.exports = router;
