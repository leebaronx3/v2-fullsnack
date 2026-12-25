import { type Response, Router } from 'express';
import { z } from 'zod';
import type { Account, MyCombo, MyShelf, NotificationKind, Notifications } from '../../shared/api.ts';
import { requireUser } from '../lib/auth.ts';
import { currentUser } from '../lib/http.ts';
import { NOTIFICATION_TYPES } from '../lib/notify.ts';
import { cards, countBy, iso, loaded, person, visibleIds, withPerson } from '../lib/serialize.ts';
import { accept, filesIn, removeStored, storedPath } from '../lib/uploads.ts';
import { invalid, optionalInteger, optionalText, optionalUrl, parse } from '../lib/validate.ts';
import {
  Build,
  BuildStep,
  Combo,
  ComboItem,
  Gender,
  Notification,
  NotificationType,
  Occupation,
  Project,
  ProjectStep,
  Save,
} from '../models/index.ts';
import { account } from './auth.ts';

const router = Router();
router.use(requireUser);

const profileForm = z.object({
  bio: optionalText('Bio', 300),
  githubUrl: optionalUrl('GitHub link'),
  birthdate: z
    .union([z.literal(''), z.iso.date('Enter a full date')])
    .optional()
    .transform((value) => value || null)
    .refine((value) => !value || Date.parse(value) < Date.now(), 'Enter a date in the past'),
  genderId: optionalInteger('Gender'),
  occupationId: optionalInteger('Occupation'),
});

router.put('/', ...accept({ profileImg: 1 }), async (req, res: Response<Account>) => {
  const user = currentUser(req);
  const form = parse(profileForm, req.body);
  if (form.genderId && !(await Gender.findByPk(form.genderId)))
    throw invalid({ genderId: 'Pick one from the list' });
  if (form.occupationId && !(await Occupation.findByPk(form.occupationId)))
    throw invalid({ occupationId: 'Pick one from the list' });

  const [image] = filesIn(req, 'profileImg');
  const previous = user.profile_img;
  await user.update({
    bio: form.bio,
    github_url: form.githubUrl,
    birthdate: form.birthdate,
    gender_id: form.genderId,
    occupation_id: form.occupationId,
    ...(image && { profile_img: storedPath(image) }),
  });
  // The shared placeholder from version 1 stays.
  if (image && previous !== 'files/0userplaceholder.png') await removeStored(previous);
  res.json(account(user));
});

// The combos to offer in "Add to combo", and whether each already holds the project.
router.get('/combos', async (req, res: Response<MyCombo[]>) => {
  const combos = await Combo.findAll({
    where: { user_id: currentUser(req).id },
    order: [['timestamp', 'DESC']],
    include: [{ model: ComboItem, as: 'items' }],
  });
  const projectId = Number(req.query.project);
  res.json(
    combos.map((c) => {
      const items = loaded(c.items);
      return {
        id: c.id,
        name: c.name,
        size: items.length,
        has: items.some((i) => i.project_id === projectId),
      };
    }),
  );
});

// Everything on the "My shelf" page.
router.get('/shelf', async (req, res: Response<MyShelf>) => {
  const user = currentUser(req);
  const [published, saves, builds] = await Promise.all([
    Project.findAll({
      attributes: ['id'],
      where: { user_id: user.id, is_visible: 1 },
      order: [['timestamp', 'DESC']],
    }),
    Save.findAll({ where: { user_id: user.id }, order: [['timestamp', 'DESC']] }),
    Build.findAll({
      where: { user_id: user.id },
      order: [['started_at', 'DESC']],
      include: [{ model: Project, as: 'project', attributes: ['id'], where: { is_visible: 1 } }],
    }),
  ]);
  const buildProjects = builds.map((b) => b.project_id);
  const visible = await visibleIds(saves.map((s) => s.project_id));
  const [publishedCards, savedCards, buildCards, totals, done] = await Promise.all([
    cards(
      published.map((p) => p.id),
      user,
    ),
    cards(
      saves.map((s) => s.project_id).filter((id) => visible.has(id)),
      user,
    ),
    cards(buildProjects, user),
    countBy(ProjectStep, 'project_id', buildProjects),
    countBy(
      BuildStep,
      'build_id',
      builds.map((b) => b.id),
    ),
  ]);
  const cardById = new Map(buildCards.map((c) => [c.id, c]));
  res.json({
    published: publishedCards,
    saved: savedCards,
    builds: builds.map((b) => ({
      id: b.id,
      status: b.status,
      repoUrl: b.repo_url,
      demoUrl: b.demo_url,
      stepsDone: done.get(b.id) ?? 0,
      stepsTotal: totals.get(b.project_id) ?? 0,
      project: loaded(cardById.get(b.project_id)),
    })),
  });
});

const kindById = new Map(
  Object.entries(NOTIFICATION_TYPES).map(([kind, { id }]) => [id, kind as NotificationKind]),
);

router.get('/notifications', async (req, res: Response<Notifications>) => {
  const where = { notified_user_id: currentUser(req).id };
  const [rows, unread] = await Promise.all([
    Notification.findAll({
      where,
      limit: 20,
      order: [
        ['timestamp', 'DESC'],
        ['id', 'DESC'],
      ],
      include: [
        { model: NotificationType, as: 'type', attributes: ['text'] },
        withPerson('actor'),
        { model: Project, as: 'project', attributes: ['id', 'name', 'is_visible'] },
      ],
    }),
    Notification.count({ where: { ...where, is_read: 0 } }),
  ]);
  res.json({
    unread,
    items: rows.map((n) => {
      const project = loaded(n.project);
      return {
        id: n.id,
        type: kindById.get(n.type_id) ?? 'other',
        text: loaded(n.type).text,
        read: Boolean(n.is_read),
        createdAt: iso(n.timestamp),
        actor: person(loaded(n.actor)),
        project: { id: project.id, name: project.name, available: Boolean(project.is_visible) },
      };
    }),
  });
});

router.post('/notifications/read', async (req, res) => {
  await Notification.update({ is_read: 1 }, { where: { notified_user_id: currentUser(req).id, is_read: 0 } });
  res.status(204).end();
});

export default router;
