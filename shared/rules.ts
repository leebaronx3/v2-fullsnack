// Rules of the site that the server and the demo in the browser have in common.
import type { NotificationKind, Profile, Stamp } from './api.ts';

export const PAGE_SIZE = 12;
export const MAX_PICTURES = 10;
export const MAX_STEPS = 20;
export const MAX_COMBO_PROJECTS = 12;
export const ACTIVITY_WEEKS = 26;

export const LOOKUPS = {
  genders: ['Female', 'Male', 'Other'],
  occupations: [
    'Student',
    'Frontend Developer',
    'Backend Developer',
    'Full Stack Developer',
    'Designer',
    'QA Engineer',
    'Other',
  ],
  levels: ['Easy', 'Medium', 'Hard'],
  techs: [
    'HTML',
    'CSS',
    'JavaScript',
    'TypeScript',
    'React',
    'Vue',
    'Angular',
    'Node.js',
    'Express',
    'Python',
    'Flask',
    'C#',
    '.NET',
    'Java',
    'MySQL',
    'PostgreSQL',
    'MongoDB',
    'Redis',
    'WebSockets',
    'Docker',
  ],
};

export const NOTIFICATION_TYPES: Record<NotificationKind, { id: number; text: string }> = {
  thread: { id: 1, text: 'started a discussion on your project' },
  like: { id: 2, text: 'liked your project' },
  commentOnProject: { id: 3, text: 'replied in a discussion on your project' },
  commentOnThread: { id: 4, text: 'replied to your discussion' },
  buildStarted: { id: 5, text: 'started building your project' },
  buildFinished: { id: 6, text: 'finished building your project' },
  cheer: { id: 7, text: 'cheered for your build' },
};

// Liking, unliking and liking again should not pile up.
export const NOTIFY_ONCE = new Set<NotificationKind>(['like', 'buildStarted', 'buildFinished', 'cheer']);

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

export interface Totals {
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

export const stampsFor = (totals: Totals): Stamp[] =>
  STAMPS.map(({ count, ...stamp }) => {
    const value = Math.min(totals[count], stamp.goal);
    return { ...stamp, value, earned: value >= stamp.goal };
  });

const DAY = 24 * 60 * 60 * 1000;
export const dayOf = (date: Date | number | string) => new Date(date).toISOString().slice(0, 10);

/** How many things happened on each day of the last half year. */
export function activityOf(days: string[]): Profile['activity'] {
  const since = dayOf(Date.now() - ACTIVITY_WEEKS * 7 * DAY);
  const activity: Profile['activity'] = {};
  for (const day of days) if (day >= since) activity[day] = (activity[day] ?? 0) + 1;
  return activity;
}
