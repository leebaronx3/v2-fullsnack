import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type { Combo as ComboJson, Created } from '../../shared/api.ts';
import { currentUser, HttpError, idParam } from '../lib/http.ts';
import { cards, loaded, person, visibleIds, withPerson } from '../lib/serialize.ts';
import { optionalText, parse, text } from '../lib/validate.ts';
import { Build, Combo, ComboItem, db, Project, type User } from '../models/index.ts';

const router = Router();
const MAX_PROJECTS = 12;
const includes = () => [withPerson(), { model: ComboItem, as: 'items' }];

/** Turns combos into JSON with one lookup for all their projects. */
async function comboJson(combos: Combo[], viewer: User | undefined): Promise<ComboJson[]> {
  const ids = [...new Set(combos.flatMap((c) => loaded(c.items).map((i) => i.project_id)))];
  const visible = await visibleIds(ids);
  const [projects, done] = await Promise.all([
    cards(
      ids.filter((id) => visible.has(id)),
      viewer,
    ),
    viewer ? Build.findAll({ where: { user_id: viewer.id, status: 'done' } }) : [],
  ]);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const finished = new Set(done.map((b) => b.project_id));
  return combos.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    author: person(loaded(c.user)),
    projects: loaded(c.items)
      .toSorted((a, b) => a.position - b.position)
      .flatMap((i) => byId.get(i.project_id) ?? [])
      .map((p) => ({ ...p, finished: finished.has(p.id) })),
  }));
}

async function findCombo(req: Request): Promise<Combo> {
  const combo = await Combo.findByPk(idParam(req, 'id'), { include: includes() });
  if (!combo) throw new HttpError(404, 'This combo does not exist, or was deleted');
  return combo;
}

async function findOwned(req: Request): Promise<Combo> {
  const user = currentUser(req);
  const combo = await findCombo(req);
  if (combo.user_id !== user.id)
    throw new HttpError(403, 'Only the person who made this combo can change it');
  return combo;
}

const comboForm = z.object({
  name: text('Name', { min: 2, max: 40 }),
  description: optionalText('Description', 300),
});
const comboEditForm = comboForm.extend({ projectIds: z.array(z.int()) });

router.get('/', async (req, res: Response<ComboJson[]>) => {
  const combos = await Combo.findAll({
    include: includes(),
    order: [
      ['timestamp', 'DESC'],
      ['id', 'DESC'],
    ],
    limit: 60,
  });
  // An empty combo is only useful to the person still filling it.
  res.json(
    (await comboJson(combos, req.user)).filter((c) => c.projects.length || c.author.id === req.user?.id),
  );
});

router.get('/:id', async (req, res: Response<ComboJson>) => {
  const [combo] = await comboJson([await findCombo(req)], req.user);
  res.json(loaded(combo));
});

router.post('/', async (req, res: Response<Created>) => {
  const user = currentUser(req);
  const combo = await Combo.create({ ...parse(comboForm, req.body), user_id: user.id });
  res.status(201).json({ id: combo.id });
});

// Saves the name, the description and the order. Projects left out of the list are removed from the combo.
router.put('/:id', async (req, res) => {
  const combo = await findOwned(req);
  const { projectIds, ...values } = parse(comboEditForm, req.body);
  const current = new Set(loaded(combo.items).map((i) => i.project_id));
  const kept = [...new Set(projectIds)].filter((id) => current.has(id));
  await db.transaction(async (transaction) => {
    await combo.update(values, { transaction });
    await ComboItem.destroy({ where: { combo_id: combo.id }, transaction });
    await ComboItem.bulkCreate(
      kept.map((project_id, position) => ({ combo_id: combo.id, project_id, position })),
      { transaction },
    );
  });
  res.status(204).end();
});

router.delete('/:id', async (req, res) => {
  const combo = await findOwned(req);
  await db.transaction(async (transaction) => {
    await ComboItem.destroy({ where: { combo_id: combo.id }, transaction });
    await combo.destroy({ transaction });
  });
  res.status(204).end();
});

router.put('/:id/projects/:projectId', async (req, res) => {
  const combo = await findOwned(req);
  const items = loaded(combo.items);
  const project = await Project.findOne({ where: { id: idParam(req, 'projectId'), is_visible: 1 } });
  if (!project) throw new HttpError(404, 'This project does not exist, or was taken down');
  if (!items.some((i) => i.project_id === project.id)) {
    if (items.length >= MAX_PROJECTS)
      throw new HttpError(400, `A combo can have up to ${MAX_PROJECTS} projects`);
    const position = Math.max(-1, ...items.map((i) => i.position)) + 1;
    await ComboItem.findOrCreate({
      where: { combo_id: combo.id, project_id: project.id },
      defaults: { combo_id: combo.id, project_id: project.id, position },
    });
  }
  res.status(204).end();
});

router.delete('/:id/projects/:projectId', async (req, res) => {
  const combo = await findOwned(req);
  await ComboItem.destroy({ where: { combo_id: combo.id, project_id: idParam(req, 'projectId') } });
  res.status(204).end();
});

export default router;
