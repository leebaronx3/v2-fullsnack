import { Op } from 'sequelize';
import type { Profile, Stamp } from '../../shared/api.ts';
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

const DAY = 24 * 60 * 60 * 1000;
const WEEKS = 26;
const dayOf = (date: Date | number) => new Date(date).toISOString().slice(0, 10);

/** The longest run of days in a row. Days are "YYYY-MM-DD". */
export function longestStreak(days: Iterable<string>): number {
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const day of [...days].sort()) {
    const time = Date.parse(day);
    run = previous !== null && time - previous === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    previous = time;
  }
  return best;
}

interface Totals {
  finished: number;
  hard: number;
  techs: number;
  cooked: number;
  cheers: number;
  updates: number;
  streak: number;
  replies: number;
}

// Stamps are worked out from what is in the database, so they are always right and nothing needs syncing.
const STAMPS: { id: string; name: string; how: string; count: keyof Totals; goal: number }[] = [
  { id: 'first-bite', name: 'First bite', how: 'Finish a build', count: 'finished', goal: 1 },
  { id: 'regular', name: 'Regular', how: 'Finish 5 builds', count: 'finished', goal: 5 },
  { id: 'extra-hot', name: 'Extra hot', how: 'Finish a hard project', count: 'hard', goal: 1 },
  {
    id: 'mixed-bag',
    name: 'Mixed bag',
    how: 'Finish builds with 6 different technologies',
    count: 'techs',
    goal: 6,
  },
  { id: 'open-kitchen', name: 'Open kitchen', how: 'Write 5 journal updates', count: 'updates', goal: 5 },
  { id: 'week-long', name: 'Seven-day snacker', how: 'Be active 7 days in a row', count: 'streak', goal: 7 },
  { id: 'chef', name: 'Chef', how: 'Publish a project someone else finishes', count: 'cooked', goal: 1 },
  { id: 'good-company', name: 'Good company', how: 'Reply in 10 discussions', count: 'replies', goal: 10 },
  { id: 'crowd-pleaser', name: 'Crowd-pleaser', how: 'Get 10 cheers', count: 'cheers', goal: 10 },
];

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

  const since = dayOf(Date.now() - WEEKS * 7 * DAY);
  const activity: Record<string, number> = {};
  for (const day of days) if (day >= since) activity[day] = (activity[day] ?? 0) + 1;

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
  const stamps = STAMPS.map(({ count, ...stamp }): Stamp => {
    const value = Math.min(totals[count], stamp.goal);
    return { ...stamp, value, earned: value >= stamp.goal };
  });
  return { activity, stamps };
}
