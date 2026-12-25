import { type Response, Router } from 'express';
import type { Profile } from '../../shared/api.ts';
import { HttpError } from '../lib/http.ts';
import { cards, isoOrNull, loaded, person } from '../lib/serialize.ts';
import { statsFor } from '../lib/stats.ts';
import { Build, Occupation, Project, User } from '../models/index.ts';

const router = Router();

// Public profile. Email, birthdate and gender are private and never included.
router.get('/:username', async (req, res: Response<Profile>) => {
  const user = await User.findOne({
    where: { username: req.params.username, is_active: 1 },
    include: [{ model: Occupation, as: 'occupation' }],
  });
  if (!user) throw new HttpError(404, 'There is no one here with that username');
  const [stats, projects, builds] = await Promise.all([
    statsFor(user.id),
    Project.findAll({
      attributes: ['id'],
      where: { user_id: user.id, is_visible: 1 },
      order: [['timestamp', 'DESC']],
    }),
    Build.findAll({
      where: { user_id: user.id, status: 'done' },
      order: [['finished_at', 'DESC']],
      include: [{ model: Project, as: 'project', attributes: ['id', 'name'], where: { is_visible: 1 } }],
    }),
  ]);
  res.json({
    ...person(user),
    ...stats,
    bio: user.bio,
    githubUrl: user.github_url,
    occupation: user.occupation?.name ?? null,
    projects: await cards(
      projects.map((p) => p.id),
      req.user,
    ),
    builds: builds.map((b) => {
      const project = loaded(b.project);
      return {
        id: b.id,
        project: { id: project.id, name: project.name },
        repoUrl: b.repo_url,
        demoUrl: b.demo_url,
        note: b.note,
        finishedAt: isoOrNull(b.finished_at),
      };
    }),
  });
});

export default router;
