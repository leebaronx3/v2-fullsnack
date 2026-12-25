import path from 'node:path';
import { type Request, type Response, Router } from 'express';
import {
  col,
  fn,
  literal,
  type ModelStatic,
  Op,
  type Order,
  type Transaction,
  type WhereOptions,
  where,
} from 'sequelize';
import { z } from 'zod';
import type { Created, ProjectCard, Project as ProjectJson, ProjectPage } from '../../shared/api.ts';
import { requireUser } from '../lib/auth.ts';
import { currentUser, HttpError, idParam } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { contains } from '../lib/query.ts';
import { cards, loaded, myBuildOf, visibleIds } from '../lib/serialize.ts';
import { accept, FILES_DIR, filesIn, removeStored, storedPath } from '../lib/uploads.ts';
import {
  invalid,
  jsonList,
  optionalInteger,
  optionalText,
  optionalUrl,
  parse,
  text,
} from '../lib/validate.ts';
import {
  BuildStep,
  DifficultyLevel,
  db,
  Like,
  Project,
  ProjectPicture,
  ProjectStep,
  ProjectTech,
  Save,
  Tech,
  type User,
} from '../models/index.ts';

const router = Router();
const PAGE_SIZE = 12;
const MAX_PICTURES = 10;
const MAX_STEPS = 20;

const idList = (value: unknown) =>
  String(value ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isSafeInteger(n) && n > 0)
    .slice(0, 30);

async function filtersFrom(query: Request['query']): Promise<WhereOptions> {
  const and: WhereOptions[] = [];
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  if (search) {
    and.push({ [Op.or]: [contains('projects.name', search), contains('projects.description', search)] });
  }
  const levels = idList(query.levels);
  if (levels.length) and.push({ difficulty_level_id: levels });
  if (query.assets === '1') and.push({ assets_src: { [Op.gt]: '' } });

  // Projects that use every selected technology.
  const techs = [...new Set(idList(query.techs))];
  if (techs.length) {
    const rows = await ProjectTech.findAll({
      attributes: ['project_id'],
      where: { tech_id: techs },
      group: ['project_id'],
      having: where(fn('COUNT', col('tech_id')), techs.length),
    });
    and.push({ id: rows.map((r) => r.project_id) });
  }
  return { is_visible: 1, [Op.and]: and };
}

const countOf = (table: string, column: string) =>
  literal(`(SELECT COUNT(*) FROM ${table} t WHERE t.${column} = projects.id)`);
const ORDERS = new Map<unknown, Order>([
  ['likes', [[countOf('users_liked_projects', 'liked_project_id'), 'DESC']]],
  ['builds', [[countOf('builds', 'project_id'), 'DESC']]],
  [
    'quickest',
    [
      [literal('CASE WHEN projects.estimated_hours IS NULL THEN 1 ELSE 0 END'), 'ASC'],
      ['estimated_hours', 'ASC'],
    ],
  ],
]);
const orderFor = (sort: unknown): Order => [
  ...((ORDERS.get(sort) ?? [['timestamp', 'DESC']]) as [string, string][]),
  ['id', 'DESC'],
];

export async function findVisible(req: Request): Promise<Project> {
  const project = await Project.findOne({ where: { id: idParam(req, 'id'), is_visible: 1 } });
  if (!project) throw new HttpError(404, 'This project does not exist, or was taken down');
  return project;
}

async function findOwned(req: Request): Promise<Project> {
  const project = await findVisible(req);
  if (project.user_id !== currentUser(req).id) {
    throw new HttpError(403, 'Only the person who published this project can change it');
  }
  return project;
}

async function details(project: Project, viewer: User | undefined): Promise<ProjectJson> {
  const where = { project_id: project.id };
  const [[card], pictures, steps, myBuild] = await Promise.all([
    cards([project.id], viewer),
    ProjectPicture.findAll({ where, order: ['id'] }),
    ProjectStep.findAll({ where, order: ['position', 'id'] }),
    viewer ? myBuildOf(viewer.id, project.id) : null,
  ]);
  return {
    ...loaded(card),
    description: project.description,
    githubUrl: project.github_url,
    assetsName: project.assets_src ? path.basename(project.assets_src).replace(/^\w+?_/, '') : null,
    pictures: pictures.map((p) => ({ id: p.id, src: p.pic_src })),
    steps: steps.map((s) => ({ id: s.id, title: s.title })),
    myBuild,
  };
}

router.get('/', async (req, res: Response<ProjectPage>) => {
  const filters = await filtersFrom(req.query);
  const page = Math.min(Math.max(Math.trunc(Number(req.query.page)) || 1, 1), 10000);
  const [total, rows] = await Promise.all([
    Project.count({ where: filters }),
    Project.findAll({
      attributes: ['id'],
      where: filters,
      order: orderFor(req.query.sort),
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
  ]);
  const items = await cards(
    rows.map((r) => r.id),
    req.user,
  );
  res.json({ total, page, pages: Math.ceil(total / PAGE_SIZE), items });
});

router.get('/random', async (req, res: Response<Created>) => {
  const filters = await filtersFrom(req.query);
  const total = await Project.count({ where: filters });
  const row = await Project.findOne({
    attributes: ['id'],
    where: filters,
    order: ['id'],
    offset: Math.floor(Math.random() * total),
  });
  if (!row) throw new HttpError(404, 'No project matches these filters');
  res.json({ id: row.id });
});

router.get('/:id', async (req, res: Response<ProjectJson>) => {
  res.json(await details(await findVisible(req), req.user));
});

// Projects that share the most technologies with this one.
router.get('/:id/similar', async (req, res: Response<ProjectCard[]>) => {
  const project = await findVisible(req);
  const techs = await ProjectTech.findAll({ where: { project_id: project.id } });
  const rows = await ProjectTech.findAll({
    attributes: ['project_id', [fn('COUNT', col('tech_id')), 'shared']],
    where: { tech_id: techs.map((t) => t.tech_id), project_id: { [Op.ne]: project.id } },
    group: ['project_id'],
    order: [
      [literal('shared'), 'DESC'],
      ['project_id', 'DESC'],
    ],
    limit: 20,
  });
  const ids = rows.map((r) => r.project_id);
  const visible = await visibleIds(ids);
  res.json(await cards(ids.filter((id) => visible.has(id)).slice(0, 5), req.user));
});

router.get('/:id/assets', async (req, res) => {
  const project = await findVisible(req);
  if (!project.assets_src) throw new HttpError(404, 'This project has no assets file');
  const file = path.basename(project.assets_src);
  const name = project.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'project';
  res.download(path.join(FILES_DIR, file), `${name} assets${path.extname(file)}`, (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: 'The assets file is missing' });
  });
});

const projectForm = z.object({
  name: text('Name', { min: 2, max: 30 }),
  description: optionalText('Description', 2000),
  githubUrl: optionalUrl('GitHub link'),
  levelId: optionalInteger('Level').refine((value) => value !== null, 'Level is required'),
  estimatedHours: optionalInteger('Hours', 1000),
  techIds: jsonList(z.int(), 'Pick technologies from the list')
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length > 0, 'Pick at least one technology'),
  steps: jsonList(
    z.object({
      id: z.int().nullish(),
      title: z.string().trim().max(120, 'Each step can be up to 120 characters'),
    }),
    'The steps could not be read',
  )
    .transform((steps) => steps.filter((s) => s.title))
    .refine((steps) => steps.length <= MAX_STEPS, `A project can have up to ${MAX_STEPS} steps`),
  removePictures: jsonList(z.int(), 'The pictures could not be read'),
  removeAssets: z
    .string()
    .optional()
    .transform((value) => value === 'true'),
});

async function readForm(req: Request, currentPictures: ProjectPicture[] = []) {
  const form = parse(projectForm, req.body);
  const removed = currentPictures.filter((p) => form.removePictures.includes(p.id));
  const added = filesIn(req, 'pictures');
  if (currentPictures.length - removed.length + added.length > MAX_PICTURES) {
    throw invalid({ pictures: `A project can have up to ${MAX_PICTURES} pictures` });
  }
  const [level, techCount] = await Promise.all([
    DifficultyLevel.findByPk(form.levelId ?? 0),
    Tech.count({ where: { id: form.techIds } }),
  ]);
  if (!level) throw invalid({ levelId: 'Pick a level from the list' });
  if (techCount !== form.techIds.length) throw invalid({ techIds: 'Pick technologies from the list' });
  return {
    techIds: form.techIds,
    steps: form.steps,
    removed,
    added,
    assets: filesIn(req, 'assets')[0],
    removeAssets: form.removeAssets,
    fields: {
      name: form.name,
      description: form.description,
      github_url: form.githubUrl,
      difficulty_level_id: level.id,
      estimated_hours: form.estimatedHours,
    },
  };
}
type ProjectForm = Awaited<ReturnType<typeof readForm>>;

async function saveParts(project_id: number, form: ProjectForm, transaction: Transaction): Promise<void> {
  await ProjectTech.destroy({ where: { project_id }, transaction });
  await ProjectTech.bulkCreate(
    form.techIds.map((tech_id) => ({ tech_id, project_id })),
    { transaction },
  );

  await ProjectPicture.destroy({ where: { id: form.removed.map((p) => p.id) }, transaction });
  await ProjectPicture.bulkCreate(
    form.added.map((f) => ({ project_id, pic_src: storedPath(f) })),
    { transaction },
  );

  // Steps keep their id when edited or reordered, so people who are mid-build don't lose their ticks.
  const rows = await ProjectStep.findAll({ where: { project_id }, transaction });
  const existing = new Map(rows.map((s) => [s.id, s]));
  for (const [position, { id, title }] of form.steps.entries()) {
    const current = existing.get(id ?? 0);
    if (current) {
      await current.update({ title, position }, { transaction });
      existing.delete(current.id);
    } else {
      await ProjectStep.create({ project_id, title, position }, { transaction });
    }
  }
  const gone = [...existing.keys()];
  await BuildStep.destroy({ where: { step_id: gone }, transaction });
  await ProjectStep.destroy({ where: { id: gone }, transaction });
}

const projectFiles = accept({ pictures: MAX_PICTURES, assets: 1 });

router.post('/', requireUser, ...projectFiles, async (req, res: Response<Created>) => {
  const form = await readForm(req);
  const project = await db.transaction(async (transaction) => {
    const created = await Project.create(
      {
        ...form.fields,
        user_id: currentUser(req).id,
        assets_src: form.assets ? storedPath(form.assets) : null,
      },
      { transaction },
    );
    await saveParts(created.id, form, transaction);
    return created;
  });
  res.status(201).json({ id: project.id });
});

router.put('/:id', requireUser, ...projectFiles, async (req, res: Response<Created>) => {
  const project = await findOwned(req);
  const form = await readForm(req, await ProjectPicture.findAll({ where: { project_id: project.id } }));
  const oldAssets = project.assets_src;
  const newAssets = form.assets ? storedPath(form.assets) : form.removeAssets ? null : oldAssets;
  await db.transaction(async (transaction) => {
    await project.update({ ...form.fields, assets_src: newAssets }, { transaction });
    await saveParts(project.id, form, transaction);
  });
  // Files go last: if the save fails, nothing has been lost.
  await Promise.all(form.removed.map((p) => removeStored(p.pic_src)));
  if (newAssets !== oldAssets) await removeStored(oldAssets);
  res.json({ id: project.id });
});

// Hides the project. Its data stays in the database, like in version 1.
router.delete('/:id', async (req, res) => {
  const project = await findOwned(req);
  await project.update({ is_visible: 0 });
  res.status(204).end();
});

function toggle(
  name: string,
  model: ModelStatic<Like | Save>,
  key: 'liked_project_id' | 'project_id',
  onAdd?: (user: User, project: Project) => Promise<void>,
) {
  router.put(`/:id/${name}`, async (req, res) => {
    const user = currentUser(req);
    const project = await findVisible(req);
    const [, created] = await model.findOrCreate({
      where: { user_id: user.id, [key]: project.id } as WhereOptions,
    });
    if (created) await onAdd?.(user, project);
    res.status(204).end();
  });
  router.delete(`/:id/${name}`, async (req, res) => {
    await model.destroy({
      where: { user_id: currentUser(req).id, [key]: idParam(req, 'id') } as WhereOptions,
    });
    res.status(204).end();
  });
}
toggle('like', Like, 'liked_project_id', (user, project) =>
  notify('like', { actorId: user.id, userId: project.user_id, projectId: project.id }),
);
toggle('save', Save, 'project_id');

export default router;
