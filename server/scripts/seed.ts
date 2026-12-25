// Fills an empty local database with made-up people and projects to look around with.
import '../config/env.ts';

import bcrypt from 'bcryptjs';
import { migrate } from '../lib/migrate.ts';
import * as m from '../models/index.ts';

const PASSWORD = 'snack1234';
const USERS: [username: string, bio: string][] = [
  ['noacodes', 'Builds small tools and finishes about half of them.'],
  ['danstack', 'Backend first. Learning to like CSS.'],
  ['mikadev', 'Bootcamp graduate, collecting portfolio projects.'],
  ['omribyte', "I review other people's builds on weekends."],
];
type Seed = [
  name: string,
  owner: number,
  level: string,
  hours: number,
  techs: string[],
  description: string,
  steps: string[],
];
const PROJECTS: Seed[] = [
  [
    'Shared Grocery List',
    0,
    'Easy',
    8,
    ['React', 'Node.js', 'WebSockets'],
    'A shopping list for a household. When one person ticks off milk, it disappears for everyone else in the shop.\n\nThe interesting part is handling two people editing the same item at once, and what happens when someone loses signal between the aisles.',
    [
      'Create lists and items',
      'Invite someone with a link',
      'Push changes live to everyone',
      'Keep working offline and sync later',
    ],
  ],
  [
    'Plant Diary',
    2,
    'Easy',
    6,
    ['HTML', 'CSS', 'JavaScript'],
    'Keep a page for every plant: a photo, when it was last watered and when it needs water again. No server needed, browser storage is enough.',
    ['Add a plant with a photo', 'Log a watering', 'Sort by who is thirstiest', 'Export the diary to a file'],
  ],
  [
    'Link Shortener',
    1,
    'Medium',
    10,
    ['Node.js', 'Express', 'Redis', 'MySQL'],
    'Short links with click statistics. Small on the surface, but redirects have to stay fast while every click is counted.\n\nStart with one table. Add the cache only once you have measured something slow.',
    [
      'Create and resolve short codes',
      'Count clicks without slowing the redirect',
      'Show clicks per day',
      'Expire old links',
      'Block abusive targets',
    ],
  ],
  [
    'Split The Bill',
    0,
    'Medium',
    14,
    ['React', 'Flask', 'Python', 'PostgreSQL'],
    'Friends on a trip pay for different things. At the end, the app works out the fewest transfers that settle everyone up.',
    [
      'Create a group',
      'Add expenses with uneven shares',
      'Calculate balances',
      'Reduce the number of transfers',
    ],
  ],
  [
    'Chess Clock',
    3,
    'Easy',
    4,
    ['TypeScript', 'CSS'],
    'Two big buttons and two timers. Good practice for state and for timing that does not drift.',
    [
      'Two timers that never run together',
      'Increment after each move',
      'Pause and reset',
      'Sound when time is low',
    ],
  ],
  [
    'Kanban Board',
    1,
    'Hard',
    25,
    ['React', 'TypeScript', 'C#', '.NET', 'PostgreSQL'],
    'Columns, cards and drag and drop that works with a keyboard too. Order is saved on the server, so think about how to move a card without renumbering the whole column.',
    [
      'Columns and cards',
      'Drag and drop',
      'The same moves from the keyboard',
      'Save order efficiently',
      'Activity history',
      'Roles for members',
    ],
  ],
  [
    'Recipe Scaler',
    2,
    'Easy',
    5,
    ['JavaScript', 'HTML', 'CSS'],
    'Paste a recipe, change the number of servings and get sensible amounts back. Nobody can measure 0.37 of an egg.',
    ['Parse amounts from text', 'Scale and round nicely', 'Convert between units'],
  ],
  [
    'Book Club',
    3,
    'Medium',
    16,
    ['Vue', 'Node.js', 'MongoDB'],
    'Groups vote on the next book, track how far everyone has read and discuss chapters without spoilers for the slower readers.',
    ['Create a club', 'Vote on the next book', 'Track reading progress', 'Hide comments past your chapter'],
  ],
  [
    'Status Page',
    1,
    'Hard',
    20,
    ['Python', 'Docker', 'React', 'Redis'],
    'Checks your sites every minute and shows a public history of what was up and what was not.',
    [
      'Run checks on a schedule',
      'Store results compactly',
      'Ninety-day history view',
      'Alert after repeated failures',
      'Package it with Docker',
    ],
  ],
  [
    'Typing Race',
    0,
    'Medium',
    12,
    ['JavaScript', 'WebSockets', 'Express'],
    "Two to five people type the same paragraph and watch each other's progress live.",
    ['Measure speed and accuracy', 'Create a room', 'Show progress live', 'Rematch without leaving'],
  ],
  [
    'Weather Postcard',
    2,
    'Easy',
    3,
    ['HTML', 'CSS', 'JavaScript'],
    "Type a city and get today's weather as an illustrated postcard you can download as an image.",
    ['Fetch the forecast', 'Draw a scene for each condition', 'Download as an image'],
  ],
  [
    'Mini Search Engine',
    3,
    'Hard',
    30,
    ['Java', 'PostgreSQL', 'Docker'],
    'Index a few thousand documents and return ranked results in milliseconds. Build the index yourself before reaching for a library.',
    [
      'Split text into terms',
      'Build an inverted index',
      'Rank with TF-IDF',
      'Highlight matches',
      'Measure speed',
    ],
  ],
];

const NOTES = [
  'Wrote the test first for once. It failed for the right reason.',
  'Spent an hour on a bug that was a missing await.',
  'Renamed half the files. Everything is easier to find now.',
  'Showed it to a friend, who pressed the one button I had not finished.',
  'Deleted more code than I wrote. Good day.',
  'Read about indexes, added one, and the slow page is not slow any more.',
  'Empty states and error messages. Boring to build, nice to have.',
];

/** The demo data points at itself by position. This fails loudly when a position is wrong. */
function at<T>(list: T[], index: number): T {
  const item = list[index];
  if (!item) throw new Error(`Nothing at position ${index}`);
  return item;
}

async function seed() {
  await migrate();
  if (await m.User.count()) {
    console.log('The database already has users, so nothing was added.');
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const users = await m.User.bulkCreate(
    USERS.map(([username, bio], i) => ({
      username,
      bio,
      email: `${username}@example.com`,
      password: hash,
      occupation_id: i + 1,
    })),
  );
  const idsByName = (rows: { id: number; name: string }[]) => {
    const ids = new Map(rows.map((r) => [r.name, r.id]));
    return (name: string) => {
      const id = ids.get(name);
      if (!id) throw new Error(`There is no ${name}`);
      return id;
    };
  };
  const levelId = idsByName(await m.DifficultyLevel.findAll());
  const techId = idsByName(await m.Tech.findAll());
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000);

  const projects: m.Project[] = [];
  for (const [i, [name, owner, level, hours, uses, description, steps]] of PROJECTS.entries()) {
    const project = await m.Project.create({
      name,
      description,
      user_id: at(users, owner).id,
      difficulty_level_id: levelId(level),
      estimated_hours: hours,
      timestamp: hoursAgo(20 + i * 31),
    });
    await m.ProjectTech.bulkCreate(uses.map((t) => ({ project_id: project.id, tech_id: techId(t) })));
    await m.ProjectStep.bulkCreate(
      steps.map((title, position) => ({ project_id: project.id, title, position })),
    );
    projects.push(project);
    const fans = users.filter((u, n) => u.id !== project.user_id && (i + n) % 3 !== 0);
    await m.Like.bulkCreate(fans.map((u) => ({ user_id: u.id, liked_project_id: project.id })));
  }

  const done = (user: number, project: number, note: string, repo: string) =>
    m.Build.create({
      user_id: at(users, user).id,
      project_id: at(projects, project).id,
      status: 'done',
      note,
      repo_url: `https://example.com/${at(users, user).username}/${repo}`,
      started_at: hoursAgo(200),
      finished_at: hoursAgo(9 + project * 17),
    });
  const finished = await done(
    2,
    0,
    'Used last-write-wins per item. Good enough for groceries.',
    'grocery-list',
  );
  await done(
    3,
    2,
    'Counting clicks in batches made redirects about as fast as with no counting.',
    'tiny-links',
  );
  await done(1, 4, 'My first TypeScript project.', 'chess-clock');
  const current = await m.Build.create({
    user_id: at(users, 0).id,
    project_id: at(projects, 2).id,
    started_at: hoursAgo(40),
  });
  const steps = await m.ProjectStep.findAll({
    where: { project_id: at(projects, 2).id },
    order: ['position'],
    limit: 2,
  });
  await m.BuildStep.bulkCreate(steps.map((s) => ({ build_id: current.id, step_id: s.id })));
  await m.BuildUpdate.bulkCreate([
    {
      build_id: current.id,
      timestamp: hoursAgo(38),
      text: 'Started with one table and a unique index on the code. Redirects work!',
    },
    {
      build_id: current.id,
      timestamp: hoursAgo(14),
      text: 'Moved click counting out of the redirect:\n```\nqueue.push(code);\nres.redirect(302, url);\n```\nThe redirect no longer waits for the database.',
    },
  ]);
  await m.BuildUpdate.create({
    build_id: finished.id,
    timestamp: hoursAgo(60),
    text: 'Sync works between two phones. Offline is next.',
  });
  await m.BuildCheer.bulkCreate([
    ...[0, 1, 3].map((i) => ({ build_id: finished.id, user_id: at(users, i).id })),
    ...[2, 3].map((i) => ({ build_id: current.id, user_id: at(users, i).id })),
  ]);
  // Some history, so the profile pages have something to show.
  for (let day = 3; day < 120; day += 1 + ((day * 7) % 5)) {
    await m.BuildUpdate.create({
      build_id: (day % 2 ? current : finished).id,
      timestamp: hoursAgo(day * 24),
      text: at(NOTES, day % NOTES.length),
    });
  }

  const combos: [name: string, description: string, owner: number, items: number[]][] = [
    [
      'From zero to full stack',
      'Start in the browser only, then add a server, then a database that has to be fast.',
      0,
      [6, 4, 0, 2],
    ],
    ['Everything live', 'Three projects that push changes to more than one screen.', 3, [0, 9, 5]],
    ['One quiet weekend', 'Small enough to finish before Sunday evening.', 2, [10, 4, 6, 1]],
  ];
  for (const [name, description, owner, items] of combos) {
    const combo = await m.Combo.create({ name, description, user_id: at(users, owner).id });
    await m.ComboItem.bulkCreate(
      items.map((i, position) => ({ combo_id: combo.id, project_id: at(projects, i).id, position })),
    );
  }
  await m.Save.bulkCreate(
    [5, 8, 11].map((i) => ({ user_id: at(users, 0).id, project_id: at(projects, i).id })),
  );

  const thread = await m.Thread.create({
    project_id: at(projects, 0).id,
    user_id: at(users, 2).id,
    timestamp: hoursAgo(18),
    topic: 'How do you handle the same item edited twice?',
    body: 'Two of us renamed "milk" at the same moment and one change vanished. Is that expected?',
  });
  await m.Comment.bulkCreate([
    {
      thread_id: thread.id,
      user_id: at(users, 0).id,
      timestamp: hoursAgo(17),
      text: 'It is, with the simplest version. Send the version you edited and let the server refuse stale ones:\n```\nif (item.version !== body.version) return res.status(409).end();\n```',
    },
    {
      thread_id: thread.id,
      user_id: at(users, 2).id,
      timestamp: hoursAgo(16),
      text: 'That worked, thanks. I show a small "changed by someone else" note on `409`.',
    },
  ]);
  await m.Notification.bulkCreate([
    {
      type_id: 1,
      acted_user_id: at(users, 2).id,
      notified_user_id: at(users, 0).id,
      project_id: at(projects, 0).id,
      timestamp: hoursAgo(18),
    },
    {
      type_id: 6,
      acted_user_id: at(users, 2).id,
      notified_user_id: at(users, 0).id,
      project_id: at(projects, 0).id,
      timestamp: hoursAgo(9),
    },
  ]);
  console.log(
    `Added ${users.length} people and ${projects.length} projects. Sign in as ${at(users, 0).username} with the password ${PASSWORD}`,
  );
}

try {
  await seed();
} finally {
  await m.db.close();
}
