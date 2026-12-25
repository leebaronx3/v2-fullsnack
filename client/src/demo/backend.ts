// The whole API, running in the browser. The live demo is hosted on GitHub Pages, which only serves files,
// so this stands in for the server there. Forms, limits and stamps come from the same shared code.

import type {
  Account,
  BuildPage,
  BuildSummary,
  Combo,
  Created,
  JournalUpdate,
  Lookups,
  MyBuild,
  MyCombo,
  MyShelf,
  Named,
  NotificationKind,
  Notifications,
  Person,
  Profile,
  Project,
  ProjectBuilds,
  ProjectCard,
  ProjectPage,
  RecentBuild,
  SearchResults,
  Thread,
} from '@shared/api';
import { PASSWORD } from '@shared/demoData';
import {
  buildForm,
  check,
  comboEditForm,
  comboForm,
  commentForm,
  type Fields,
  loginForm,
  passwordForm,
  profileForm,
  projectForm,
  signupForm,
  threadForm,
  updateForm,
} from '@shared/forms';
import {
  activityOf,
  dayOf,
  LOOKUPS,
  longestStreak,
  MAX_COMBO_PROJECTS,
  MAX_PICTURES,
  NOTIFICATION_TYPES,
  NOTIFY_ONCE,
  PAGE_SIZE,
  stampsFor,
} from '@shared/rules';
import type { z } from 'zod';
import { ApiError } from '../lib/api';
import { hashPassword, storeAssets, storePicture } from './files';
import {
  type DemoBuild,
  type DemoCombo,
  type DemoProject,
  type DemoThread,
  type DemoUser,
  loadState,
  type State,
  saveState,
} from './state';

const now = () => new Date().toISOString();
const newest = <T>(list: T[], date: (item: T) => string | null) =>
  list.toSorted((a, b) => (date(b) ?? '').localeCompare(date(a) ?? ''));
const named = (names: string[]): Named[] => names.map((name, i) => ({ id: i + 1, name }));

const notFound = (message: string) => new ApiError(message, 404);
const invalid = (fields: Fields) => new ApiError('Some fields need fixing', 400, fields);
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = check(schema, input);
  if ('fields' in result) throw invalid(result.fields);
  return result.data;
}

/** One request: the data, who is asking, and what every route needs to answer. */
class Request {
  readonly state: State = loadState();
  readonly params: string[];
  readonly query: URLSearchParams;
  readonly body: unknown;
  readonly files: FormData | null;

  constructor(params: string[], query: URLSearchParams, body: unknown) {
    this.params = params;
    this.query = query;
    this.files = body instanceof FormData ? body : null;
    this.body =
      body instanceof FormData
        ? Object.fromEntries([...body].filter(([, value]) => typeof value === 'string'))
        : body;
  }

  id = () => this.state.nextId++;
  num = (index: number) => Number(this.params[index]);
  fileList = (name: string) => (this.files?.getAll(name) ?? []).filter((f): f is File => f instanceof File);

  get viewer(): DemoUser | undefined {
    return this.state.users.find((u) => u.id === this.state.me);
  }
  /** The signed-in user, or a 401 answer. */
  get user(): DemoUser {
    if (!this.viewer) throw new ApiError('Sign in to do this', 401);
    return this.viewer;
  }

  person(id: number): Person {
    const user = this.state.users.find((u) => u.id === id);
    if (!user) throw notFound('There is no one here with that username');
    return { id, username: user.username, avatar: user.avatar };
  }

  project(id = this.num(0)): DemoProject {
    const project = this.state.projects.find((p) => p.id === id && p.visible);
    if (!project) throw notFound('This project does not exist, or was taken down');
    return project;
  }
  ownProject(): DemoProject {
    const project = this.project();
    if (project.userId !== this.user.id) {
      throw new ApiError('Only the person who published this project can change it', 403);
    }
    return project;
  }
  isVisible = (projectId: number) => this.state.projects.some((p) => p.id === projectId && p.visible);

  card(project: DemoProject): ProjectCard {
    const { likes, saves, builds, me } = this.state;
    const about = (rows: { projectId: number }[]) => rows.filter((r) => r.projectId === project.id);
    const mine = (rows: { userId: number; projectId: number }[]) =>
      rows.some((r) => r.projectId === project.id && r.userId === me);
    return {
      id: project.id,
      name: project.name,
      level: { id: project.levelId, name: LOOKUPS.levels[project.levelId - 1] ?? '' },
      techs: project.techIds.map((id) => ({ id, name: LOOKUPS.techs[id - 1] ?? '' })),
      cover: project.pictures[0]?.src ?? null,
      hasAssets: Boolean(project.assets),
      estimatedHours: project.estimatedHours,
      createdAt: project.createdAt,
      author: this.person(project.userId),
      likes: about(likes).length,
      builds: about(builds).length,
      steps: project.steps.length,
      liked: mine(likes),
      saved: mine(saves),
    };
  }

  buildOf = (userId: number | undefined, projectId: number) =>
    this.state.builds.find((b) => b.userId === userId && b.projectId === projectId);
  myBuild(): DemoBuild {
    const build = this.buildOf(this.user.id, this.project().id);
    if (!build) throw notFound('You have not started building this project');
    return build;
  }

  notify(kind: NotificationKind, userId: number, projectId: number): void {
    const actorId = this.user.id;
    if (actorId === userId) return;
    const { notifications } = this.state;
    const same = notifications.some(
      (n) => n.kind === kind && n.actorId === actorId && n.userId === userId && n.projectId === projectId,
    );
    if (same && NOTIFY_ONCE.has(kind)) return;
    notifications.push({ id: this.id(), kind, actorId, userId, projectId, read: false, createdAt: now() });
  }
}

const accountJson = (user: DemoUser): Account => {
  const { password: _, ...account } = user;
  return account;
};
const myBuildJson = (b: DemoBuild): MyBuild => ({
  id: b.id,
  status: b.status,
  repoUrl: b.repoUrl,
  demoUrl: b.demoUrl,
  note: b.note,
  startedAt: b.startedAt,
  finishedAt: b.finishedAt,
  doneSteps: b.steps.map((s) => s.id),
});
const summary = (r: Request, b: DemoBuild): BuildSummary => ({
  id: b.id,
  status: b.status,
  user: r.person(b.userId),
  repoUrl: b.repoUrl,
  demoUrl: b.demoUrl,
  note: b.note,
  startedAt: b.startedAt,
  finishedAt: b.finishedAt,
  cheers: b.cheers.length,
  updates: b.updates.length,
});
const threadJson = (r: Request, t: DemoThread): Thread => ({
  id: t.id,
  topic: t.topic,
  body: t.body,
  createdAt: t.createdAt,
  author: r.person(t.userId),
  comments: t.comments.map((c) => ({
    id: c.id,
    text: c.text,
    createdAt: c.createdAt,
    author: r.person(c.userId),
  })),
});
const comboJson = (r: Request, c: DemoCombo): Combo => ({
  id: c.id,
  name: c.name,
  description: c.description,
  author: r.person(c.userId),
  projects: c.projectIds.filter(r.isVisible).map((id) => ({
    ...r.card(r.project(id)),
    finished: r.buildOf(r.viewer?.id, id)?.status === 'done',
  })),
});

// ---------- Projects

const idList = (value: string | null) => (value ?? '').split(',').map(Number).filter(Boolean);

function filtered(r: Request): DemoProject[] {
  const search = (r.query.get('search') ?? '').trim().toLowerCase();
  const levels = idList(r.query.get('levels'));
  const techs = idList(r.query.get('techs'));
  return r.state.projects.filter(
    (p) =>
      p.visible &&
      `${p.name}\n${p.description ?? ''}`.toLowerCase().includes(search) &&
      (!levels.length || levels.includes(p.levelId)) &&
      techs.every((t) => p.techIds.includes(t)) &&
      (r.query.get('assets') !== '1' || p.assets),
  );
}

function listProjects(r: Request): ProjectPage {
  const cards = newest(filtered(r), (p) => p.createdAt).map((p) => r.card(p));
  const orders: Record<string, (a: ProjectCard, b: ProjectCard) => number> = {
    likes: (a, b) => b.likes - a.likes || b.id - a.id,
    builds: (a, b) => b.builds - a.builds || b.id - a.id,
    quickest: (a, b) => (a.estimatedHours ?? Infinity) - (b.estimatedHours ?? Infinity) || b.id - a.id,
  };
  const order = orders[r.query.get('sort') ?? ''];
  if (order) cards.sort(order);
  const page = Math.max(1, Math.trunc(Number(r.query.get('page'))) || 1);
  return {
    total: cards.length,
    page,
    pages: Math.ceil(cards.length / PAGE_SIZE),
    items: cards.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  };
}

function randomProject(r: Request): Created {
  const list = filtered(r);
  const project = list[Math.floor(Math.random() * list.length)];
  if (!project) throw notFound('No project matches these filters');
  return { id: project.id };
}

function getProject(r: Request): Project {
  const p = r.project();
  const build = r.buildOf(r.viewer?.id, p.id);
  return {
    ...r.card(p),
    description: p.description,
    githubUrl: p.githubUrl,
    assetsName: p.assets?.name ?? null,
    pictures: p.pictures,
    steps: p.steps,
    myBuild: build ? myBuildJson(build) : null,
  };
}

function similar(r: Request): ProjectCard[] {
  const project = r.project();
  return r.state.projects
    .filter((p) => p.visible && p.id !== project.id)
    .map((p) => ({ p, shared: p.techIds.filter((t) => project.techIds.includes(t)).length }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared || b.p.id - a.p.id)
    .slice(0, 5)
    .map(({ p }) => r.card(p));
}

async function saveProject(r: Request, project?: DemoProject): Promise<Created> {
  const userId = r.user.id;
  const form = parse(projectForm, r.body);
  const kept = (project?.pictures ?? []).filter((p) => !form.removePictures.includes(p.id));
  const added = r.fileList('pictures');
  if (kept.length + added.length > MAX_PICTURES) {
    throw invalid({ pictures: `A project can have up to ${MAX_PICTURES} pictures` });
  }
  const { levelId } = form;
  if (!levelId || !LOOKUPS.levels[levelId - 1]) throw invalid({ levelId: 'Pick a level from the list' });
  const [assetsFile] = r.fileList('assets');
  const pictures = await Promise.all(added.map(storePicture));
  const assets = assetsFile
    ? await storeAssets(assetsFile)
    : form.removeAssets
      ? null
      : (project?.assets ?? null);

  // Steps keep their id when edited or reordered, so people who are mid-build don't lose their ticks.
  const known = new Set(project?.steps.map((s) => s.id));
  const steps = form.steps.map((s) => ({ id: s.id && known.has(s.id) ? s.id : r.id(), title: s.title }));
  const saved: DemoProject = {
    id: project?.id ?? r.id(),
    userId,
    createdAt: project?.createdAt ?? now(),
    visible: true,
    name: form.name,
    description: form.description,
    githubUrl: form.githubUrl,
    levelId,
    estimatedHours: form.estimatedHours,
    techIds: form.techIds,
    steps,
    pictures: [...kept, ...pictures.map((src) => ({ id: r.id(), src }))],
    assets,
  };
  r.state.projects = [...r.state.projects.filter((p) => p.id !== saved.id), saved];
  const left = new Set(steps.map((s) => s.id));
  for (const build of r.state.builds.filter((b) => b.projectId === saved.id)) {
    build.steps = build.steps.filter((s) => left.has(s.id));
  }
  return { id: saved.id };
}

/** Likes and saves work the same way. */
const toggle = (table: 'likes' | 'saves', on: boolean) => (r: Request) => {
  const userId = r.user.id;
  const projectId = r.num(0);
  const rest = r.state[table].filter((x) => x.userId !== userId || x.projectId !== projectId);
  if (on) {
    const project = r.project();
    rest.push({ userId, projectId });
    if (table === 'likes') r.notify('like', project.userId, projectId);
  }
  r.state[table] = rest;
  return null;
};

// ---------- Builds

function projectBuilds(r: Request): ProjectBuilds {
  const project = r.project();
  const builds = newest(
    r.state.builds.filter((b) => b.projectId === project.id),
    (b) => b.finishedAt,
  ).map((b) => summary(r, b));
  const unfinished = builds.filter((b) => b.status !== 'done');
  return {
    building: unfinished.length,
    finished: builds.filter((b) => b.status === 'done'),
    inProgress: unfinished.filter((b) => b.updates > 0),
  };
}

const isPublic = (b: DemoBuild) => b.status === 'done' || b.updates.length > 0;

function buildPage(r: Request): BuildPage {
  const project = r.project();
  const user = r.state.users.find((u) => u.username.toLowerCase() === r.params[1]?.toLowerCase());
  const build = user && r.buildOf(user.id, project.id);
  const mine = user !== undefined && user.id === r.viewer?.id;
  if (!build || !(mine || isPublic(build))) throw notFound('There is no public build here yet');
  const done = new Set(build.steps.map((s) => s.id));
  return {
    ...summary(r, build),
    mine,
    cheered: r.viewer !== undefined && build.cheers.includes(r.viewer.id),
    project: r.card(project),
    steps: project.steps.map((s) => ({ ...s, done: done.has(s.id) })),
    updates: newest(build.updates, (u) => u.createdAt),
  };
}

function startBuild(r: Request): MyBuild {
  const userId = r.user.id;
  const project = r.project();
  let build = r.buildOf(userId, project.id);
  if (!build) {
    build = {
      id: r.id(),
      userId,
      projectId: project.id,
      status: 'building',
      repoUrl: null,
      demoUrl: null,
      note: null,
      startedAt: now(),
      finishedAt: null,
      steps: [],
      updates: [],
      cheers: [],
    };
    r.state.builds.push(build);
    r.notify('buildStarted', project.userId, project.id);
  }
  return myBuildJson(build);
}

function updateBuild(r: Request): MyBuild {
  const build = r.myBuild();
  const { status, ...links } = parse(buildForm, r.body);
  const finishing = status === 'done';
  if (finishing && !links.repoUrl && !links.demoUrl) {
    throw invalid({ repoUrl: 'Add a link to the code or to the live version' });
  }
  Object.assign(build, links, { status, finishedAt: finishing ? (build.finishedAt ?? now()) : null });
  if (finishing) r.notify('buildFinished', r.project().userId, build.projectId);
  return myBuildJson(build);
}

const tickStep = (on: boolean) => (r: Request) => {
  const build = r.myBuild();
  const id = r.num(1);
  if (!r.project().steps.some((s) => s.id === id)) {
    throw notFound('This step is not part of the project anymore');
  }
  build.steps = build.steps.filter((s) => s.id !== id);
  if (on) build.steps.push({ id, at: now() });
  return null;
};

function addUpdate(r: Request): JournalUpdate {
  const build = r.myBuild();
  const update = { id: r.id(), text: parse(updateForm, r.body).text, createdAt: now() };
  build.updates.push(update);
  return update;
}

const cheer = (on: boolean) => (r: Request) => {
  const userId = r.user.id;
  const build = r.state.builds.find((b) => b.id === r.num(0));
  if (!build || !r.isVisible(build.projectId) || !isPublic(build)) {
    throw notFound('There is no public build here yet');
  }
  if (build.userId === userId) throw new ApiError('You can’t cheer for your own build', 400);
  build.cheers = build.cheers.filter((id) => id !== userId);
  if (on) {
    build.cheers.push(userId);
    r.notify('cheer', build.userId, build.projectId);
  }
  return null;
};

// ---------- Discussions

function findThread(r: Request, matches: (t: DemoThread) => boolean): DemoThread {
  const thread = r.state.threads.find((t) => matches(t) && r.isVisible(t.projectId));
  if (!thread) throw notFound('This discussion was deleted');
  return thread;
}
function checkCanDelete(r: Request, authorId: number, thread: DemoThread): void {
  if (![authorId, r.project(thread.projectId).userId].includes(r.user.id)) {
    throw new ApiError('You can only delete your own messages', 403);
  }
}

function addThread(r: Request): Thread {
  const userId = r.user.id;
  const project = r.project();
  const form = parse(threadForm, r.body);
  const thread = { id: r.id(), projectId: project.id, userId, ...form, createdAt: now(), comments: [] };
  r.state.threads.push(thread);
  r.notify('thread', project.userId, project.id);
  return threadJson(r, thread);
}

function addComment(r: Request): Thread['comments'][number] {
  const user = r.user;
  const thread = findThread(r, (t) => t.id === r.num(0));
  const comment = {
    id: r.id(),
    userId: user.id,
    text: parse(commentForm, r.body).text,
    createdAt: now(),
  };
  thread.comments.push(comment);
  const ownerId = r.project(thread.projectId).userId;
  r.notify('commentOnThread', thread.userId, thread.projectId);
  if (ownerId !== thread.userId) r.notify('commentOnProject', ownerId, thread.projectId);
  return { id: comment.id, text: comment.text, createdAt: comment.createdAt, author: r.person(user.id) };
}

function removeThread(r: Request): null {
  const thread = findThread(r, (t) => t.id === r.num(0));
  checkCanDelete(r, thread.userId, thread);
  r.state.threads = r.state.threads.filter((t) => t !== thread);
  return null;
}
function removeComment(r: Request): null {
  const has = (t: DemoThread) => t.comments.find((c) => c.id === r.num(0));
  const thread = findThread(r, (t) => Boolean(has(t)));
  checkCanDelete(r, has(thread)?.userId ?? 0, thread);
  thread.comments = thread.comments.filter((c) => c.id !== r.num(0));
  return null;
}

// ---------- Combos

function findCombo(r: Request): DemoCombo {
  const combo = r.state.combos.find((c) => c.id === r.num(0));
  if (!combo) throw notFound('This combo does not exist, or was deleted');
  return combo;
}
function ownCombo(r: Request): DemoCombo {
  const userId = r.user.id;
  const combo = findCombo(r);
  if (combo.userId !== userId) throw new ApiError('Only the person who made this combo can change it', 403);
  return combo;
}
function addToCombo(r: Request): null {
  const combo = ownCombo(r);
  const { id } = r.project(r.num(1));
  if (combo.projectIds.includes(id)) return null;
  if (combo.projectIds.length >= MAX_COMBO_PROJECTS) {
    throw new ApiError(`A combo can have up to ${MAX_COMBO_PROJECTS} projects`, 400);
  }
  combo.projectIds.push(id);
  return null;
}

// ---------- People

async function signup(r: Request): Promise<Account> {
  const form = parse(signupForm, r.body);
  const taken = (matches: (u: DemoUser) => boolean) => r.state.users.some(matches);
  const fields: Fields = {
    ...(taken((u) => u.username.toLowerCase() === form.username.toLowerCase()) && {
      username: 'That username is taken',
    }),
    ...(taken((u) => u.email === form.email) && { email: 'There is already an account with this email' }),
  };
  if (Object.keys(fields).length) throw invalid(fields);
  const user: DemoUser = {
    id: r.id(),
    username: form.username,
    email: form.email,
    password: await hashPassword(form.password),
    avatar: null,
    bio: null,
    githubUrl: null,
    birthdate: null,
    genderId: null,
    occupationId: null,
  };
  r.state.users.push(user);
  r.state.me = user.id;
  return accountJson(user);
}

async function passwordMatches(user: DemoUser, password: string): Promise<boolean> {
  if (!user.password) return password === PASSWORD;
  return (await hashPassword(password, user.password.salt)).hash === user.password.hash;
}

async function login(r: Request): Promise<Account> {
  const form = check(loginForm, r.body);
  if ('fields' in form) throw new ApiError('Enter your username and password', 400);
  const user = r.state.users.find((u) => u.username.toLowerCase() === form.data.username.toLowerCase());
  if (!user || !(await passwordMatches(user, form.data.password))) {
    throw new ApiError('Wrong username or password', 401);
  }
  r.state.me = user.id;
  return accountJson(user);
}

async function changePassword(r: Request): Promise<null> {
  const user = r.user;
  const form = parse(passwordForm, r.body);
  if (!(await passwordMatches(user, form.currentPassword))) {
    throw invalid({ currentPassword: 'That is not your current password' });
  }
  user.password = await hashPassword(form.newPassword);
  return null;
}

async function saveProfile(r: Request): Promise<Account> {
  const user = r.user;
  Object.assign(user, parse(profileForm, r.body));
  const [image] = r.fileList('profileImg');
  if (image) user.avatar = await storePicture(image);
  return accountJson(user);
}

function profile(r: Request): Profile {
  const { state } = r;
  const user = state.users.find((u) => u.username.toLowerCase() === r.params[0]?.toLowerCase());
  if (!user) throw notFound('There is no one here with that username');
  const own = <T extends { userId: number }>(rows: T[]) => rows.filter((row) => row.userId === user.id);
  const builds = own(state.builds);
  const done = builds.filter((b) => b.status === 'done');
  const projects = newest(
    own(state.projects).filter((p) => p.visible),
    (p) => p.createdAt,
  );
  const doneProjects = state.projects.filter((p) => done.some((b) => b.projectId === p.id));
  const comments = state.threads.flatMap((t) => own(t.comments).map((c) => ({ ...c, threadId: t.id })));
  const updates = builds.flatMap((b) => b.updates);
  const days = [
    ...[...projects, ...own(state.threads), ...comments, ...updates].map((row) => row.createdAt),
    ...builds.flatMap((b) => [b.startedAt, b.finishedAt, ...b.steps.map((s) => s.at)]),
  ].flatMap((date) => (date ? dayOf(date) : []));
  return {
    ...r.person(user.id),
    bio: user.bio,
    githubUrl: user.githubUrl,
    occupation: LOOKUPS.occupations[(user.occupationId ?? 0) - 1] ?? null,
    projects: projects.map((p) => r.card(p)),
    builds: newest(done, (b) => b.finishedAt)
      .filter((b) => r.isVisible(b.projectId))
      .map((b) => ({
        id: b.id,
        project: { id: b.projectId, name: r.project(b.projectId).name },
        repoUrl: b.repoUrl,
        demoUrl: b.demoUrl,
        note: b.note,
        finishedAt: b.finishedAt,
      })),
    activity: activityOf(days),
    stamps: stampsFor({
      finished: done.length,
      hard: doneProjects.filter((p) => LOOKUPS.levels[p.levelId - 1] === 'Hard').length,
      techs: new Set(doneProjects.flatMap((p) => p.techIds)).size,
      cooked: state.builds.filter(
        (b) => b.status === 'done' && b.userId !== user.id && projects.some((p) => p.id === b.projectId),
      ).length,
      cheers: builds.reduce((sum, b) => sum + b.cheers.length, 0),
      updates: updates.length,
      streak: longestStreak(new Set(days)),
      replies: new Set(comments.map((c) => c.threadId)).size,
    }),
  };
}

function shelf(r: Request): MyShelf {
  const userId = r.user.id;
  const own = <T extends { userId: number }>(rows: T[]) => rows.filter((row) => row.userId === userId);
  return {
    published: newest(
      own(r.state.projects).filter((p) => p.visible),
      (p) => p.createdAt,
    ).map((p) => r.card(p)),
    saved: own(r.state.saves)
      .filter((s) => r.isVisible(s.projectId))
      .map((s) => r.card(r.project(s.projectId))),
    builds: newest(own(r.state.builds), (b) => b.startedAt)
      .filter((b) => r.isVisible(b.projectId))
      .map((b) => {
        const project = r.card(r.project(b.projectId));
        return {
          id: b.id,
          status: b.status,
          repoUrl: b.repoUrl,
          demoUrl: b.demoUrl,
          stepsDone: b.steps.length,
          stepsTotal: project.steps,
          project,
        };
      }),
  };
}

function notifications(r: Request): Notifications {
  const userId = r.user.id;
  const mine = newest(
    r.state.notifications.filter((n) => n.userId === userId),
    (n) => n.createdAt,
  );
  return {
    unread: mine.filter((n) => !n.read).length,
    items: mine.slice(0, 20).map((n) => ({
      id: n.id,
      type: n.kind,
      text: NOTIFICATION_TYPES[n.kind].text,
      read: n.read,
      createdAt: n.createdAt,
      actor: r.person(n.actorId),
      project: {
        id: n.projectId,
        name: r.state.projects.find((p) => p.id === n.projectId)?.name ?? '',
        available: r.isVisible(n.projectId),
      },
    })),
  };
}

function search(r: Request): SearchResults {
  const q = (r.query.get('q') ?? '').trim().toLowerCase();
  const find = <T>(list: T[], name: (item: T) => string) =>
    list
      .filter((item) => q && name(item).toLowerCase().includes(q))
      .toSorted((a, b) => name(a).localeCompare(name(b)))
      .slice(0, 5);
  const { projects, users, combos } = r.state;
  return {
    projects: find(
      projects.filter((p) => p.visible),
      (p) => p.name,
    ).map(({ id, name }) => ({ id, name })),
    people: find(users, (u) => u.username).map((u) => r.person(u.id)),
    techs: find(named(LOOKUPS.techs), (t) => t.name),
    combos: find(combos, (c) => c.name).map(({ id, name }) => ({ id, name })),
  };
}

// ---------- The table of routes. A ":" part is handed to the route in r.params, in order.

type Route = (r: Request) => unknown;
const ROUTES: Record<string, Route> = {
  'GET /lookups': (): Lookups => ({
    genders: named(LOOKUPS.genders),
    occupations: named(LOOKUPS.occupations),
    levels: named(LOOKUPS.levels),
    techs: named(LOOKUPS.techs).toSorted((a, b) => a.name.localeCompare(b.name)),
  }),
  'GET /auth/me': (r): Account | null => (r.viewer ? accountJson(r.viewer) : null),
  'POST /auth/signup': signup,
  'POST /auth/login': login,
  'POST /auth/logout': (r) => {
    r.state.me = null;
    return null;
  },
  'PUT /auth/password': changePassword,
  'PUT /me': saveProfile,
  'GET /me/shelf': shelf,
  'GET /me/notifications': notifications,
  'POST /me/notifications/read': (r) => {
    for (const n of r.state.notifications) if (n.userId === r.user.id) n.read = true;
    return null;
  },
  'GET /me/combos': (r): MyCombo[] =>
    r.state.combos
      .filter((c) => c.userId === r.user.id)
      .toReversed()
      .map((c) => ({
        id: c.id,
        name: c.name,
        size: c.projectIds.length,
        has: c.projectIds.includes(Number(r.query.get('project'))),
      })),
  'GET /users/:username': profile,
  'GET /search': search,

  'GET /projects': listProjects,
  'POST /projects': (r) => saveProject(r),
  'GET /projects/random': randomProject,
  'GET /projects/builds/recent': (r): RecentBuild[] =>
    newest(
      r.state.builds.filter((b) => b.status === 'done' && r.isVisible(b.projectId)),
      (b) => b.finishedAt,
    )
      .slice(0, 6)
      .map((b) => ({ ...summary(r, b), project: { id: b.projectId, name: r.project(b.projectId).name } })),
  'GET /projects/:id': getProject,
  'PUT /projects/:id': (r) => saveProject(r, r.ownProject()),
  'DELETE /projects/:id': (r) => {
    r.ownProject().visible = false;
    return null;
  },
  'GET /projects/:id/assets': (r) => {
    const { assets } = r.project();
    if (!assets) throw notFound('This project has no assets file');
    return assets;
  },
  'GET /projects/:id/similar': similar,
  'PUT /projects/:id/like': toggle('likes', true),
  'DELETE /projects/:id/like': toggle('likes', false),
  'PUT /projects/:id/save': toggle('saves', true),
  'DELETE /projects/:id/save': toggle('saves', false),

  'GET /projects/:id/builds': projectBuilds,
  'GET /projects/:id/builds/:username': buildPage,
  'POST /projects/:id/build': startBuild,
  'PUT /projects/:id/build': updateBuild,
  'DELETE /projects/:id/build': (r) => {
    const build = r.myBuild();
    r.state.builds = r.state.builds.filter((b) => b !== build);
    return null;
  },
  'PUT /projects/:id/build/steps/:step': tickStep(true),
  'DELETE /projects/:id/build/steps/:step': tickStep(false),
  'POST /projects/:id/build/updates': addUpdate,
  'DELETE /projects/:id/build/updates/:update': (r) => {
    const build = r.myBuild();
    build.updates = build.updates.filter((u) => u.id !== r.num(1));
    return null;
  },
  'PUT /builds/:id/cheer': cheer(true),
  'DELETE /builds/:id/cheer': cheer(false),

  'GET /projects/:id/threads': (r): Thread[] => {
    const project = r.project();
    return newest(
      r.state.threads.filter((t) => t.projectId === project.id),
      (t) => t.createdAt,
    ).map((t) => threadJson(r, t));
  },
  'POST /projects/:id/threads': addThread,
  'POST /threads/:id/comments': addComment,
  'DELETE /threads/:id': removeThread,
  'DELETE /comments/:id': removeComment,

  'GET /combos': (r): Combo[] =>
    r.state.combos
      .toReversed()
      .map((c) => comboJson(r, c))
      .filter((c) => c.projects.length || c.author.id === r.viewer?.id),
  'POST /combos': (r): Created => {
    const combo = { id: r.id(), userId: r.user.id, ...parse(comboForm, r.body), projectIds: [] };
    r.state.combos.push(combo);
    return { id: combo.id };
  },
  'GET /combos/:id': (r) => comboJson(r, findCombo(r)),
  'PUT /combos/:id': (r) => {
    const combo = ownCombo(r);
    const { projectIds, ...values } = parse(comboEditForm, r.body);
    const kept = [...new Set(projectIds)].filter((id) => combo.projectIds.includes(id));
    Object.assign(combo, values, { projectIds: kept });
    return null;
  },
  'DELETE /combos/:id': (r) => {
    const combo = ownCombo(r);
    r.state.combos = r.state.combos.filter((c) => c !== combo);
    return null;
  },
  'PUT /combos/:id/projects/:project': addToCombo,
  'DELETE /combos/:id/projects/:project': (r) => {
    const combo = ownCombo(r);
    combo.projectIds = combo.projectIds.filter((id) => id !== r.num(1));
    return null;
  },
};
const MATCHERS = Object.entries(ROUTES).map(([key, route]) => ({
  pattern: new RegExp(`^${key.replace(/:\w+/g, '([^/]+)')}$`),
  route,
}));

let queue: Promise<unknown> = Promise.resolve();

/** Answers a request like the server would. One at a time, so two changes never overwrite each other. */
export function handle<T>(method: string, path: string, body?: unknown): Promise<T> {
  const answer = queue.then(async () => {
    const url = new URL(path, 'http://demo');
    for (const { pattern, route } of MATCHERS) {
      const match = pattern.exec(`${method} ${url.pathname}`);
      if (!match) continue;
      const request = new Request(match.slice(1).map(decodeURIComponent), url.searchParams, body);
      const result = (await route(request)) as T;
      if (method !== 'GET' && !saveState(request.state)) {
        throw new ApiError('The demo has no more room in this browser. Use fewer or smaller pictures.', 400);
      }
      return result;
    }
    throw notFound('Not found');
  });
  queue = answer.catch(() => {});
  return answer;
}
