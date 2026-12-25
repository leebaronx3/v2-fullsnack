import { Op } from 'sequelize';
import type { Profile } from '../../shared/api.ts';
import { activityOf, dayOf, longestStreak, stampsFor, type Totals } from '../../shared/rules.ts';
import {
  Build,
  BuildCheer,
  BuildStep,
  BuildUpdate,
  Comment,
  DifficultyLevel,
  Project,
  ProjectTech,
  Thread,
} from '../models/index.ts';

export async function statsFor(userId: number): Promise<Pick<Profile, 'activity' | 'stamps'>> {
  const [builds, projects, threads, comments, hardLevel] = await Promise.all([
    Build.findAll({ where: { user_id: userId } }),
    Project.findAll({ attributes: ['id', 'timestamp'], where: { user_id: userId, is_visible: 1 } }),
    Thread.findAll({ attributes: ['id', 'timestamp'], where: { user_id: userId } }),
    Comment.findAll({ attributes: ['id', 'timestamp', 'thread_id'], where: { user_id: userId } }),
    DifficultyLevel.findOne({ where: { name: 'Hard' } }),
  ]);
  const buildIds = builds.map((b) => b.id);
  const done = builds.filter((b) => b.status === 'done');
  const doneProjects = done.map((b) => b.project_id);
  const [updates, steps, cheers, techs, hard, cooked] = await Promise.all([
    BuildUpdate.findAll({ attributes: ['id', 'timestamp'], where: { build_id: buildIds } }),
    BuildStep.findAll({ where: { build_id: buildIds } }),
    BuildCheer.count({ where: { build_id: buildIds } }),
    ProjectTech.count({ distinct: true, col: 'tech_id', where: { project_id: doneProjects } }),
    hardLevel ? Project.count({ where: { id: doneProjects, difficulty_level_id: hardLevel.id } }) : 0,
    Build.count({
      where: { project_id: projects.map((p) => p.id), status: 'done', user_id: { [Op.ne]: userId } },
    }),
  ]);

  const days = [
    ...[projects, threads, comments, updates].flatMap((rows) => rows.map((row) => row.timestamp)),
    ...builds.flatMap((b) => [b.started_at, b.finished_at]),
    ...steps.map((s) => s.done_at),
  ].flatMap((date) => (date ? dayOf(date) : []));

  const totals: Totals = {
    finished: done.length,
    hard,
    techs,
    cooked,
    cheers,
    updates: updates.length,
    streak: longestStreak(new Set(days)),
    replies: new Set(comments.map((c) => c.thread_id)).size,
  };
  return { activity: activityOf(days), stamps: stampsFor(totals) };
}
