import { type Response, Router } from 'express';
import { Op } from 'sequelize';
import type { Named, SearchResults } from '../../shared/api.ts';
import { contains } from '../lib/query.ts';
import { person } from '../lib/serialize.ts';
import { Combo, Project, Tech, User } from '../models/index.ts';

const router = Router();
const named = ({ id, name }: Named): Named => ({ id, name });

// Quick search over everything that has a page of its own.
router.get('/', async (req, res: Response<SearchResults>) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
  if (!q) {
    res.json({ projects: [], people: [], techs: [], combos: [] });
    return;
  }
  const byName = { order: ['name'], limit: 5 };
  const [projects, people, techs, combos] = await Promise.all([
    Project.findAll({ where: { [Op.and]: [contains('name', q), { is_visible: 1 }] }, ...byName }),
    User.findAll({
      where: { [Op.and]: [contains('username', q), { is_active: 1 }] },
      order: ['username'],
      limit: 5,
    }),
    Tech.findAll({ where: contains('name', q), ...byName }),
    Combo.findAll({ where: contains('name', q), ...byName }),
  ]);
  res.json({
    projects: projects.map(named),
    people: people.map(person),
    techs: techs.map(named),
    combos: combos.map(named),
  });
});

export default router;
