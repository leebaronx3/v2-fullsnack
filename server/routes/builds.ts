import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type {
  BuildPage,
  BuildSummary,
  JournalUpdate,
  MyBuild,
  ProjectBuilds,
  RecentBuild,
} from '../../shared/api.ts';
import { currentUser, HttpError, idParam } from '../lib/http.ts';
import { notify } from '../lib/notify.ts';
import { cards, countBy, iso, isoOrNull, loaded, myBuildOf, person, withPerson } from '../lib/serialize.ts';
import { invalid, optionalText, optionalUrl, parse, text } from '../lib/validate.ts';
import {
  Build,
  BuildCheer,
  BuildStep,
  BuildUpdate,
  db,
  Project,
  ProjectStep,
  User,
} from '../models/index.ts';
import { findVisible } from './projects.ts';

const router = Router();

/** Needs builds that were loaded with their user. */
async function summaries(rows: Build[]): Promise<BuildSummary[]> {
  const ids = rows.map((b) => b.id);
  const [cheers, updates] = await Promise.all([
    countBy(BuildCheer, 'build_id', ids),
    countBy(BuildUpdate, 'build_id', ids),
  ]);
  return rows.map((b) => ({
    id: b.id,
    status: b.status,
    user: person(loaded(b.user)),
    repoUrl: b.repo_url,
    demoUrl: b.demo_url,
    note: b.note,
    startedAt: iso(b.started_at),
    finishedAt: isoOrNull(b.finished_at),
    cheers: cheers.get(b.id) ?? 0,
    updates: updates.get(b.id) ?? 0,
  }));
}

async function findMine(req: Request) {
  const user = currentUser(req);
  const project = await findVisible(req);
  const build = await Build.findOne({ where: { user_id: user.id, project_id: project.id } });
  if (!build) throw new HttpError(404, 'You have not started building this project');
  return { user, project, build };
}

// Finished builds from everyone, for the home page.
router.get('/builds/recent', async (_req, res: Response<RecentBuild[]>) => {
  const rows = await Build.findAll({
    where: { status: 'done' },
    limit: 6,
    order: [['finished_at', 'DESC']],
    include: [
      withPerson(),
      { model: Project, as: 'project', attributes: ['id', 'name'], where: { is_visible: 1 } },
    ],
  });
  const projects = new Map(rows.map((b) => [b.id, loaded(b.project)]));
  res.json(
    (await summaries(rows)).map((b) => {
      const { id, name } = loaded(projects.get(b.id));
      return { ...b, project: { id, name } };
    }),
  );
});

router.get('/:id/builds', async (req, res: Response<ProjectBuilds>) => {
  const project = await findVisible(req);
  const builds = await summaries(
    await Build.findAll({
      where: { project_id: project.id },
      order: [
        ['finished_at', 'DESC'],
        ['id', 'DESC'],
      ],
      include: [withPerson()],
    }),
  );
  const unfinished = builds.filter((b) => b.status !== 'done');
  res.json({
    building: unfinished.length,
    finished: builds.filter((b) => b.status === 'done').slice(0, 50),
    // Someone who only pressed "Start" has not chosen to show anything yet.
    inProgress: unfinished.filter((b) => b.updates > 0).slice(0, 20),
  });
});

// The page of one person's build. Public once it is finished or has a journal update.
router.get('/:id/builds/:username', async (req, res: Response<BuildPage>) => {
  const project = await findVisible(req);
  const user = await User.findOne({ where: { username: req.params.username, is_active: 1 } });
  const build =
    user &&
    (await Build.findOne({
      where: { project_id: project.id, user_id: user.id },
      include: [withPerson(), { model: BuildStep, as: 'doneSteps' }, { model: BuildUpdate, as: 'updates' }],
      order: [
        ['updates', 'timestamp', 'DESC'],
        ['updates', 'id', 'DESC'],
      ],
    }));
  const mine = Boolean(user && req.user?.id === user.id);
  const updates = build?.updates ?? [];
  if (!build || !(mine || build.status === 'done' || updates.length)) {
    throw new HttpError(404, 'There is no public build here yet');
  }
  const [[card], [summary], steps, cheer] = await Promise.all([
    cards([project.id], req.user),
    summaries([build]),
    ProjectStep.findAll({ where: { project_id: project.id }, order: ['position', 'id'] }),
    req.user ? BuildCheer.findOne({ where: { build_id: build.id, user_id: req.user.id } }) : null,
  ]);
  const done = new Set(loaded(build.doneSteps).map((s) => s.step_id));
  res.json({
    ...loaded(summary),
    mine,
    cheered: Boolean(cheer),
    project: loaded(card),
    steps: steps.map((s) => ({ id: s.id, title: s.title, done: done.has(s.id) })),
    updates: updates.map(updateJson),
  });
});

const updateJson = (u: BuildUpdate): JournalUpdate => ({
  id: u.id,
  text: u.text,
  createdAt: iso(u.timestamp),
});

router.post('/:id/build', async (req, res: Response<MyBuild | null>) => {
  const user = currentUser(req);
  const project = await findVisible(req);
  const [, created] = await Build.findOrCreate({ where: { user_id: user.id, project_id: project.id } });
  if (created) {
    await notify('buildStarted', { actorId: user.id, userId: project.user_id, projectId: project.id });
  }
  res.status(created ? 201 : 200).json(await myBuildOf(user.id, project.id));
});

const buildForm = z.object({
  status: z.enum(['building', 'done']).default('building'),
  repoUrl: optionalUrl('Code link'),
  demoUrl: optionalUrl('Live link'),
  note: optionalText('Note', 300),
});

// Finishing a build, or changing the links on one that is already finished.
router.put('/:id/build', async (req, res: Response<MyBuild | null>) => {
  const { user, project, build } = await findMine(req);
  const form = parse(buildForm, req.body);
  const finishing = form.status === 'done';
  if (finishing && !form.repoUrl && !form.demoUrl) {
    throw invalid({ repoUrl: 'Add a link to the code or to the live version' });
  }
  await build.update({
    status: form.status,
    repo_url: form.repoUrl,
    demo_url: form.demoUrl,
    note: form.note,
    finished_at: finishing ? (build.finished_at ?? new Date()) : null,
  });
  if (finishing) {
    await notify('buildFinished', { actorId: user.id, userId: project.user_id, projectId: project.id });
  }
  res.json(await myBuildOf(user.id, project.id));
});

router.delete('/:id/build', async (req, res) => {
  const { build } = await findMine(req);
  await db.transaction(async (transaction) => {
    const where = { build_id: build.id };
    await BuildStep.destroy({ where, transaction });
    await BuildUpdate.destroy({ where, transaction });
    await BuildCheer.destroy({ where, transaction });
    await build.destroy({ transaction });
  });
  res.status(204).end();
});

const updateForm = z.object({ text: text('Update', { max: 1000 }) });

router.post('/:id/build/updates', async (req, res: Response<JournalUpdate>) => {
  const { build } = await findMine(req);
  const form = parse(updateForm, req.body);
  res.status(201).json(updateJson(await BuildUpdate.create({ build_id: build.id, text: form.text })));
});

router.delete('/:id/build/updates/:updateId', async (req, res) => {
  const { build } = await findMine(req);
  await BuildUpdate.destroy({ where: { id: idParam(req, 'updateId'), build_id: build.id } });
  res.status(204).end();
});

async function buildAndStep(req: Request) {
  const { project, build } = await findMine(req);
  const step = await ProjectStep.findOne({ where: { id: idParam(req, 'stepId'), project_id: project.id } });
  if (!step) throw new HttpError(404, 'This step is not part of the project anymore');
  return { build_id: build.id, step_id: step.id };
}

router.put('/:id/build/steps/:stepId', async (req, res) => {
  await BuildStep.findOrCreate({ where: await buildAndStep(req) });
  res.status(204).end();
});

router.delete('/:id/build/steps/:stepId', async (req, res) => {
  await BuildStep.destroy({ where: await buildAndStep(req) });
  res.status(204).end();
});

export default router;
