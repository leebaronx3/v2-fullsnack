import type { BuildStatus, NotificationKind } from '@shared/api';
import {
  at,
  CHEERS,
  COMBOS,
  CURRENT_BUILD,
  FINISHED_BUILDS,
  finishedHoursAgo,
  journalUpdates,
  likesProject,
  PROJECTS,
  projectAge,
  SAVED,
  THREAD,
  USERS,
} from '@shared/demoData';
import { LOOKUPS } from '@shared/rules';

// The tables of the demo. They live in this browser only, as one JSON text.

export interface DemoUser {
  id: number;
  username: string;
  email: string;
  /** Null for the people of the demo data, who all share the published demo password. */
  password: { salt: string; hash: string } | null;
  avatar: string | null;
  bio: string | null;
  githubUrl: string | null;
  birthdate: string | null;
  genderId: number | null;
  occupationId: number | null;
}
export interface DemoProject {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  githubUrl: string | null;
  levelId: number;
  estimatedHours: number | null;
  techIds: number[];
  steps: { id: number; title: string }[];
  pictures: { id: number; src: string }[];
  assets: { name: string; url: string } | null;
  createdAt: string;
  visible: boolean;
}
export interface DemoBuild {
  id: number;
  userId: number;
  projectId: number;
  status: BuildStatus;
  repoUrl: string | null;
  demoUrl: string | null;
  note: string | null;
  startedAt: string;
  finishedAt: string | null;
  steps: { id: number; at: string }[];
  updates: { id: number; text: string; createdAt: string }[];
  cheers: number[];
}
export interface DemoCombo {
  id: number;
  userId: number;
  name: string;
  description: string | null;
  projectIds: number[];
}
export interface DemoThread {
  id: number;
  projectId: number;
  userId: number;
  topic: string;
  body: string | null;
  createdAt: string;
  comments: { id: number; userId: number; text: string; createdAt: string }[];
}
export interface DemoNotification {
  id: number;
  kind: NotificationKind;
  actorId: number;
  userId: number;
  projectId: number;
  read: boolean;
  createdAt: string;
}
export interface State {
  nextId: number;
  /** Who is signed in. */
  me: number | null;
  users: DemoUser[];
  projects: DemoProject[];
  likes: { userId: number; projectId: number }[];
  saves: { userId: number; projectId: number }[];
  builds: DemoBuild[];
  combos: DemoCombo[];
  threads: DemoThread[];
  notifications: DemoNotification[];
}

export function freshState(now = Date.now()): State {
  const ago = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
  const idOf = (list: string[], name: string) => list.indexOf(name) + 1;
  // Demo people and projects are numbered from 1, like in a new database. Everything else starts at 1000.
  let nextId = 1000;
  const id = () => nextId++;

  const projects = PROJECTS.map(
    ([name, owner, level, estimatedHours, techs, description, steps], i): DemoProject => ({
      id: i + 1,
      userId: owner + 1,
      name,
      description,
      githubUrl: null,
      levelId: idOf(LOOKUPS.levels, level),
      estimatedHours,
      techIds: techs.map((t) => idOf(LOOKUPS.techs, t)),
      steps: steps.map((title) => ({ id: id(), title })),
      pictures: [],
      assets: null,
      createdAt: ago(projectAge(i)),
      visible: true,
    }),
  );
  const journal = (build: 'current' | 'finished') =>
    journalUpdates()
      .filter((u) => u.build === build)
      .map((u) => ({ id: id(), text: u.text, createdAt: ago(u.hoursAgo) }));

  const builds = FINISHED_BUILDS.map(
    (b, i): DemoBuild => ({
      id: id(),
      userId: b.user + 1,
      projectId: b.project + 1,
      status: 'done',
      repoUrl: `https://example.com/${at(USERS, b.user)[0]}/${b.repo}`,
      demoUrl: null,
      note: b.note,
      startedAt: ago(200),
      finishedAt: ago(finishedHoursAgo(b.project)),
      steps: [],
      updates: i === 0 ? journal('finished') : [],
      cheers: i === 0 ? CHEERS.finished.map((u) => u + 1) : [],
    }),
  );
  builds.push({
    id: id(),
    userId: CURRENT_BUILD.user + 1,
    projectId: CURRENT_BUILD.project + 1,
    status: 'building',
    repoUrl: null,
    demoUrl: null,
    note: null,
    startedAt: ago(CURRENT_BUILD.startedHoursAgo),
    finishedAt: null,
    steps: at(projects, CURRENT_BUILD.project)
      .steps.slice(0, CURRENT_BUILD.stepsDone)
      .map((s) => ({ id: s.id, at: ago(1) })),
    updates: journal('current'),
    cheers: CHEERS.current.map((u) => u + 1),
  });

  const news = { actorId: 3, userId: 1, projectId: 1, read: false };
  return {
    me: null,
    users: USERS.map(([username, bio], i) => ({
      id: i + 1,
      username,
      email: `${username}@example.com`,
      password: null,
      avatar: null,
      bio,
      githubUrl: null,
      birthdate: null,
      genderId: null,
      occupationId: i + 1,
    })),
    projects,
    likes: PROJECTS.flatMap((_, p) =>
      USERS.flatMap((_u, u) => (likesProject(p, u) ? [{ userId: u + 1, projectId: p + 1 }] : [])),
    ),
    saves: SAVED.map((p) => ({ userId: 1, projectId: p + 1 })),
    builds,
    combos: COMBOS.map((c, i) => ({
      id: i + 1,
      userId: c.owner + 1,
      name: c.name,
      description: c.description,
      projectIds: c.projects.map((p) => p + 1),
    })),
    threads: [
      {
        id: id(),
        projectId: THREAD.project + 1,
        userId: THREAD.user + 1,
        topic: THREAD.topic,
        body: THREAD.body,
        createdAt: ago(THREAD.hoursAgo),
        comments: THREAD.comments.map((c) => ({
          id: id(),
          userId: c.user + 1,
          text: c.text,
          createdAt: ago(c.hoursAgo),
        })),
      },
    ],
    notifications: [
      { ...news, id: id(), kind: 'thread', createdAt: ago(THREAD.hoursAgo) },
      { ...news, id: id(), kind: 'buildFinished', createdAt: ago(finishedHoursAgo(0)) },
    ],
    nextId,
  };
}

// Change the number when State changes shape: a visitor with older data then starts fresh.
const KEY = 'fullsnack-demo-1';
let memory: State | null = null;

/** Read again for every request, so two open tabs agree with each other. */
export function loadState(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    // No storage, or damaged data. The demo then works until the page is closed.
  }
  memory ??= freshState();
  return structuredClone(memory);
}

/** Answers whether there was room. Pictures are what fills the few megabytes a browser gives a site. */
export function saveState(state: State): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') return false;
    memory = state;
    return true;
  }
}

export function resetDemo(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored then.
  }
  memory = null;
}
