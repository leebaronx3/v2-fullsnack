import { type Response, Router } from 'express';
import type { Lookups } from '../../shared/api.ts';
import { DifficultyLevel, Gender, Occupation, Tech } from '../models/index.ts';

const router = Router();

router.get('/', async (_req, res: Response<Lookups>) => {
  const [genders, occupations, levels, techs] = await Promise.all([
    Gender.findAll({ order: ['id'] }),
    Occupation.findAll({ order: ['id'] }),
    DifficultyLevel.findAll({ order: ['id'] }),
    Tech.findAll({ order: ['name'] }),
  ]);
  res.json({ genders, occupations, levels, techs });
});

export default router;
