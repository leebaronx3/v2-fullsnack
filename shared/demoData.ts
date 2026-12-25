// Made-up people and projects to look around with. Used by `npm run seed` and by the demo in the browser.
// Entries point at each other by position, and times are in hours before now.

export const PASSWORD = 'snack1234';
export const USERS: [username: string, bio: string][] = [
  ['noacodes', 'Builds small tools and finishes about half of them.'],
  ['danstack', 'Backend first. Learning to like CSS.'],
  ['mikadev', 'Bootcamp graduate, collecting portfolio projects.'],
  ['omribyte', "I review other people's builds on weekends."],
];
export type SeedProject = [
  name: string,
  owner: number,
  level: string,
  hours: number,
  techs: string[],
  description: string,
  steps: string[],
];
export const PROJECTS: SeedProject[] = [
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

export const NOTES = [
  'Wrote the test first for once. It failed for the right reason.',
  'Spent an hour on a bug that was a missing await.',
  'Renamed half the files. Everything is easier to find now.',
  'Showed it to a friend, who pressed the one button I had not finished.',
  'Deleted more code than I wrote. Good day.',
  'Read about indexes, added one, and the slow page is not slow any more.',
  'Empty states and error messages. Boring to build, nice to have.',
];

export const FINISHED_BUILDS = [
  {
    user: 2,
    project: 0,
    repo: 'grocery-list',
    note: 'Used last-write-wins per item. Good enough for groceries.',
  },
  {
    user: 3,
    project: 2,
    repo: 'tiny-links',
    note: 'Counting clicks in batches made redirects about as fast as with no counting.',
  },
  { user: 1, project: 4, repo: 'chess-clock', note: 'My first TypeScript project.' },
];
/** noacodes, in the middle of building the link shortener. */
export const CURRENT_BUILD = { user: 0, project: 2, startedHoursAgo: 40, stepsDone: 2 };

export interface SeedUpdate {
  build: 'current' | 'finished';
  hoursAgo: number;
  text: string;
}
/** Journals of the current build and of the first finished one. */
export function journalUpdates(): SeedUpdate[] {
  const updates: SeedUpdate[] = [
    {
      build: 'current',
      hoursAgo: 38,
      text: 'Started with one table and a unique index on the code. Redirects work!',
    },
    {
      build: 'current',
      hoursAgo: 14,
      text: 'Moved click counting out of the redirect:\n```\nqueue.push(code);\nres.redirect(302, url);\n```\nThe redirect no longer waits for the database.',
    },
    { build: 'finished', hoursAgo: 60, text: 'Sync works between two phones. Offline is next.' },
  ];
  // Some history, so the profile pages have something to show.
  for (let day = 3; day < 120; day += 1 + ((day * 7) % 5)) {
    updates.push({
      build: day % 2 ? 'current' : 'finished',
      hoursAgo: day * 24,
      text: at(NOTES, day % NOTES.length),
    });
  }
  return updates;
}
export const CHEERS = { finished: [0, 1, 3], current: [2, 3] };

export const COMBOS = [
  {
    name: 'From zero to full stack',
    description: 'Start in the browser only, then add a server, then a database that has to be fast.',
    owner: 0,
    projects: [6, 4, 0, 2],
  },
  {
    name: 'Everything live',
    description: 'Three projects that push changes to more than one screen.',
    owner: 3,
    projects: [0, 9, 5],
  },
  {
    name: 'One quiet weekend',
    description: 'Small enough to finish before Sunday evening.',
    owner: 2,
    projects: [10, 4, 6, 1],
  },
];
/** Saved for later by the first person. */
export const SAVED = [5, 8, 11];

export const THREAD = {
  project: 0,
  user: 2,
  hoursAgo: 18,
  topic: 'How do you handle the same item edited twice?',
  body: 'Two of us renamed "milk" at the same moment and one change vanished. Is that expected?',
  comments: [
    {
      user: 0,
      hoursAgo: 17,
      text: 'It is, with the simplest version. Send the version you edited and let the server refuse stale ones:\n```\nif (item.version !== body.version) return res.status(409).end();\n```',
    },
    {
      user: 2,
      hoursAgo: 16,
      text: 'That worked, thanks. I show a small "changed by someone else" note on `409`.',
    },
  ],
};

/** Who likes a project: everyone but its owner, minus a few so the numbers differ. */
export const likesProject = (project: number, user: number) =>
  at(PROJECTS, project)[1] !== user && (project + user) % 3 !== 0;
export const projectAge = (project: number) => 20 + project * 31;
export const finishedHoursAgo = (project: number) => 9 + project * 17;

/** The demo data points at itself by position. This fails loudly when a position is wrong. */
export function at<T>(list: T[], index: number): T {
  const item = list[index];
  if (!item) throw new Error(`Nothing at position ${index}`);
  return item;
}
