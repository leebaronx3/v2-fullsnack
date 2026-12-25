// The shapes the API sends. The server is checked against them and the client is built on them,
// so a change on one side that breaks the other fails the type check. Dates are ISO strings.

export interface Named {
  id: number;
  name: string;
}

export interface Person {
  id: number;
  username: string;
  avatar: string | null;
}

export interface Lookups {
  genders: Named[];
  occupations: Named[];
  levels: Named[];
  techs: Named[];
}

/** The signed-in person's own details. Never sent to anyone else. */
export interface Account extends Person {
  email: string;
  birthdate: string | null;
  genderId: number | null;
  occupationId: number | null;
  bio: string | null;
  githubUrl: string | null;
}

export interface ProjectCard extends Named {
  level: Named;
  techs: Named[];
  cover: string | null;
  hasAssets: boolean;
  estimatedHours: number | null;
  createdAt: string;
  author: Person;
  likes: number;
  builds: number;
  steps: number;
  liked: boolean;
  saved: boolean;
}

export interface ProjectPage {
  total: number;
  page: number;
  pages: number;
  items: ProjectCard[];
}

export type BuildStatus = 'building' | 'done';

export interface MyBuild {
  id: number;
  status: BuildStatus;
  repoUrl: string | null;
  demoUrl: string | null;
  note: string | null;
  startedAt: string;
  finishedAt: string | null;
  doneSteps: number[];
}

export interface Project extends Omit<ProjectCard, 'steps'> {
  description: string | null;
  githubUrl: string | null;
  assetsName: string | null;
  pictures: { id: number; src: string }[];
  steps: { id: number; title: string }[];
  myBuild: MyBuild | null;
}

export interface BuildSummary {
  id: number;
  status: BuildStatus;
  user: Person;
  repoUrl: string | null;
  demoUrl: string | null;
  note: string | null;
  startedAt: string;
  finishedAt: string | null;
  cheers: number;
  updates: number;
}

export interface RecentBuild extends BuildSummary {
  project: Named;
}

export interface ProjectBuilds {
  /** Everyone who has started and not finished, including people who have not written anything. */
  building: number;
  finished: BuildSummary[];
  inProgress: BuildSummary[];
}

export interface JournalUpdate {
  id: number;
  text: string;
  createdAt: string;
}

export interface BuildPage extends Omit<BuildSummary, 'updates'> {
  mine: boolean;
  cheered: boolean;
  project: ProjectCard;
  steps: { id: number; title: string; done: boolean }[];
  updates: JournalUpdate[];
}

export interface Combo extends Named {
  description: string | null;
  author: Person;
  projects: (ProjectCard & { finished: boolean })[];
}

export interface MyCombo extends Named {
  size: number;
  /** Whether it holds the project that was asked about. */
  has: boolean;
}

export interface Comment {
  id: number;
  text: string;
  createdAt: string;
  author: Person;
}

export interface Thread {
  id: number;
  topic: string;
  body: string | null;
  createdAt: string;
  author: Person;
  comments: Comment[];
}

export type NotificationKind =
  'thread' | 'like' | 'commentOnProject' | 'commentOnThread' | 'buildStarted' | 'buildFinished' | 'cheer';

export interface Notifications {
  unread: number;
  items: {
    id: number;
    type: NotificationKind | 'other';
    text: string;
    read: boolean;
    createdAt: string;
    actor: Person;
    project: Named & { available: boolean };
  }[];
}

export interface ShelfBuild {
  id: number;
  status: BuildStatus;
  repoUrl: string | null;
  demoUrl: string | null;
  stepsDone: number;
  stepsTotal: number;
  project: ProjectCard;
}

export interface MyShelf {
  published: ProjectCard[];
  saved: ProjectCard[];
  builds: ShelfBuild[];
}

export interface Stamp {
  id: string;
  name: string;
  how: string;
  value: number;
  goal: number;
  earned: boolean;
}

export interface Profile extends Person {
  bio: string | null;
  githubUrl: string | null;
  occupation: string | null;
  projects: ProjectCard[];
  builds: {
    id: number;
    project: Named;
    repoUrl: string | null;
    demoUrl: string | null;
    note: string | null;
    finishedAt: string | null;
  }[];
  /** Number of actions per day, by "YYYY-MM-DD" in UTC, for the last 26 weeks. */
  activity: Record<string, number>;
  stamps: Stamp[];
}

export interface SearchResults {
  projects: Named[];
  people: Person[];
  techs: Named[];
  combos: Named[];
}

export interface Created {
  id: number;
}

export interface ApiProblem {
  message: string;
  fields?: Record<string, string>;
}
