import './setup.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import request, { type Response } from 'supertest';
import type { Notifications, Project, ProjectCard, Stamp } from '../../shared/api.ts';
import { longestStreak } from '../../shared/rules.ts';
import app from '../app.ts';
import { draftToText, migrate } from '../lib/migrate.ts';
import { FILES_DIR } from '../lib/uploads.ts';
import { BuildCheer, db } from '../models/index.ts';

type Agent = ReturnType<typeof request.agent>;
type AnyAgent = Agent | ReturnType<typeof request>;

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const filesBefore = new Set(fs.readdirSync(FILES_DIR));
const newFiles = () => fs.readdirSync(FILES_DIR).filter((f) => !filesBefore.has(f));

let owner: Agent;
let other: Agent;

/** Typed access to the body of an answer. */
const body = <T>(res: Response) => res.body as T;
const fieldsOf = (res: Response) => Object.keys(body<{ fields: Record<string, string> }>(res).fields).sort();

async function signup(username: string): Promise<Agent> {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/signup')
    .send({ username, email: `${username}@example.com`, password: 'secret123' })
    .expect(201);
  return agent;
}
async function createProject(agent: Agent, fields: Record<string, string | number> = {}): Promise<number> {
  const form = {
    name: 'Test project',
    levelId: 1,
    techIds: '[1,2]',
    steps: '[{"title":"One"},{"title":"Two"}]',
  };
  const res = await agent
    .post('/api/projects')
    .field({ ...form, ...fields })
    .expect(201);
  return res.body.id;
}
const project = async (id: number, agent: AnyAgent = request(app)) =>
  body<Project>(await agent.get(`/api/projects/${id}`).expect(200));
async function stepsOf(id: number) {
  const [one, two] = (await project(id)).steps;
  assert.ok(one && two);
  return [one, two] as const;
}
const notificationsOf = async (agent: Agent, projectId: number) =>
  body<Notifications>(await agent.get('/api/me/notifications').expect(200)).items.filter(
    (n) => n.project.id === projectId,
  );

before(async () => {
  await migrate();
  owner = await signup('owner1');
  other = await signup('other1');
});
after(async () => {
  for (const file of newFiles()) fs.rmSync(`${FILES_DIR}/${file}`);
  await db.close();
});

test('sign up reports every problem at once', async () => {
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ username: 'a!', email: 'nope', password: 'short' })
    .expect(400);
  assert.deepEqual(fieldsOf(res), ['email', 'password', 'username']);
});

test('a username or email can only be used once', async () => {
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ username: 'owner1', email: 'OWNER1@example.com', password: 'secret123' })
    .expect(400);
  assert.ok(res.body.fields.username && res.body.fields.email);
});

test('a session cookie cannot be made up', async () => {
  for (const cookie of [
    'fsCookie=1',
    'fsSession=1',
    'fsSession=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidiI6MH0.',
  ]) {
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
    assert.equal(res.body, null);
  }
});

test('wrong password and unknown user get the same answer', async () => {
  const a = await request(app)
    .post('/api/auth/login')
    .send({ username: 'owner1', password: 'wrong1234' })
    .expect(401);
  const b = await request(app)
    .post('/api/auth/login')
    .send({ username: 'nobody', password: 'wrong1234' })
    .expect(401);
  assert.deepEqual(a.body, b.body);
});

test('changing the password signs out other devices', async () => {
  const first = await signup('devices1');
  const second = request.agent(app);
  await second.post('/api/auth/login').send({ username: 'devices1', password: 'secret123' }).expect(200);
  await first
    .put('/api/auth/password')
    .send({ currentPassword: 'wrong', newPassword: 'another123' })
    .expect(400);
  await first
    .put('/api/auth/password')
    .send({ currentPassword: 'secret123', newPassword: 'another123' })
    .expect(204);
  assert.equal((await first.get('/api/auth/me')).body.username, 'devices1');
  assert.equal((await second.get('/api/auth/me')).body, null);
});

test('publishing needs an account and valid fields', async () => {
  await request(app).post('/api/projects').field({ name: 'x' }).expect(401);
  const res = await owner
    .post('/api/projects')
    .field({ name: 'x', githubUrl: 'javascript:alert(1)', techIds: '[]' })
    .expect(400);
  assert.deepEqual(fieldsOf(res), ['githubUrl', 'levelId', 'name', 'techIds']);
  const unknown = await owner
    .post('/api/projects')
    .field({ name: 'Fine', levelId: 9, techIds: '[1]' })
    .expect(400);
  assert.deepEqual(fieldsOf(unknown), ['levelId']);
});

test('only the owner can change or remove a project', async () => {
  const id = await createProject(owner);
  await other.put(`/api/projects/${id}`).field({ name: 'Stolen', levelId: 1, techIds: '[1]' }).expect(403);
  await other.delete(`/api/projects/${id}`).expect(403);
  await owner.delete(`/api/projects/${id}`).expect(204);
  await request(app).get(`/api/projects/${id}`).expect(404);
});

test('pictures are checked, replaced and cleaned up', async () => {
  const start = newFiles().length;
  const base = { name: 'Pictures', levelId: 1, techIds: '[1]' };
  await owner
    .post('/api/projects')
    .field(base)
    .attach('pictures', Buffer.from('<script>'), 'fake.png')
    .expect(400);
  await owner
    .post('/api/projects')
    .field({ ...base, name: '' })
    .attach('pictures', PNG, 'real.png')
    .expect(400);
  assert.equal(newFiles().length, start, 'rejected uploads are deleted');

  const {
    body: { id },
  } = await owner.post('/api/projects').field(base).attach('pictures', PNG, 'real.png').expect(201);
  const [picture] = (await project(id)).pictures;
  assert.ok(picture);
  await request(app).get(`/public/${picture.src}`).expect(200);
  await owner
    .put(`/api/projects/${id}`)
    .field({ ...base, removePictures: JSON.stringify([picture.id]) })
    .expect(200);
  assert.equal((await project(id)).pictures.length, 0);
  await request(app).get(`/public/${picture.src}`).expect(404);
});

test('assets can be uploaded, downloaded and removed', async () => {
  const base = { name: 'With assets', levelId: 1, techIds: '[1]' };
  const {
    body: { id },
  } = await owner
    .post('/api/projects')
    .field(base)
    .attach('assets', Buffer.from('zip'), 'kit.zip')
    .expect(201);
  const res = await request(app).get(`/api/projects/${id}/assets`).expect(200);
  assert.match(res.headers['content-disposition'] ?? '', /With assets assets\.zip/);
  await owner
    .put(`/api/projects/${id}`)
    .field({ ...base, removeAssets: 'true' })
    .expect(200);
  await request(app).get(`/api/projects/${id}/assets`).expect(404);
});

test('search and filters', async () => {
  const id = await createProject(owner, { name: '100% Findable', techIds: '[3,4]', levelId: 3 });
  const ids = async (query: string) =>
    body<{ items: ProjectCard[] }>(await request(app).get(`/api/projects?${query}`).expect(200)).items.map(
      (p) => p.id,
    );
  assert.deepEqual(await ids('search=100%25%20find'), [id]);
  assert.deepEqual(await ids('techs=3,4'), [id]);
  assert.deepEqual(await ids('techs=3,5'), []);
  assert.deepEqual(await ids('levels=3'), [id]);
  for (const sort of ['likes', 'builds', 'quickest', 'constructor', '1;DROP TABLE users'])
    assert.ok((await ids(`sort=${encodeURIComponent(sort)}`)).length);
  assert.equal((await request(app).get('/api/projects/random?levels=3').expect(200)).body.id, id);
  await request(app).get('/api/projects/random?techs=19').expect(404);
});

test('likes count once and notify once', async () => {
  const id = await createProject(owner);
  await request(app).put(`/api/projects/${id}/like`).expect(401);
  await other.put(`/api/projects/${id}/like`).expect(204);
  await other.put(`/api/projects/${id}/like`).expect(204);
  assert.equal((await project(id)).likes, 1);
  await other.delete(`/api/projects/${id}/like`).expect(204);
  await other.put(`/api/projects/${id}/like`).expect(204);
  assert.equal((await notificationsOf(owner, id)).length, 1);
  await owner.post('/api/me/notifications/read').expect(204);
  assert.equal((await owner.get('/api/me/notifications')).body.unread, 0);
});

test('a build goes from start to finish', async () => {
  const id = await createProject(owner);
  const [one, two] = await stepsOf(id);
  await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(404);
  await other.post(`/api/projects/${id}/build`).expect(201);
  await other.post(`/api/projects/${id}/build`).expect(200);
  await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(204);
  await other.put(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
  await other.delete(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
  assert.deepEqual((await project(id, other)).myBuild?.doneSteps, [one.id]);

  await other.put(`/api/projects/${id}/build`).send({ status: 'done' }).expect(400);
  await other
    .put(`/api/projects/${id}/build`)
    .send({ status: 'done', repoUrl: 'https://example.com/x' })
    .expect(200);
  const { body: builds } = await request(app).get(`/api/projects/${id}/builds`).expect(200);
  assert.equal(builds.finished[0].user.username, 'other1');
  assert.equal((await other.get('/api/me/shelf').expect(200)).body.builds[0].stepsDone, 1);
  assert.equal((await request(app).get('/api/users/other1').expect(200)).body.builds.length, 1);
});

test('editing steps keeps the progress of people who are building', async () => {
  const id = await createProject(owner);
  const [one, two] = await stepsOf(id);
  await other.post(`/api/projects/${id}/build`);
  await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(204);
  await other.put(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
  const steps = JSON.stringify([{ title: 'New first' }, { id: one.id, title: 'Renamed' }]);
  await owner
    .put(`/api/projects/${id}`)
    .field({ name: 'Edited', levelId: 1, techIds: '[1]', steps })
    .expect(200);
  const after = await project(id, other);
  assert.deepEqual(
    after.steps.map((s) => s.title),
    ['New first', 'Renamed'],
  );
  assert.deepEqual(after.myBuild?.doneSteps, [one.id]);
});

test('a journal makes a build public, and cheers count once', async () => {
  const id = await createProject(owner);
  const page = `/api/projects/${id}/builds/other1`;
  await other.post(`/api/projects/${id}/build`).expect(201);
  await request(app).get(page).expect(404);
  const buildId = (await other.get(page).expect(200)).body.id;
  await owner.put(`/api/builds/${buildId}/cheer`).expect(404);

  const { body: update } = await other
    .post(`/api/projects/${id}/build/updates`)
    .send({ text: 'Day one' })
    .expect(201);
  await owner.post(`/api/projects/${id}/build/updates`).send({ text: 'Not my build' }).expect(404);
  await other.put(`/api/builds/${buildId}/cheer`).expect(400);
  await owner.put(`/api/builds/${buildId}/cheer`).expect(204);
  await owner.put(`/api/builds/${buildId}/cheer`).expect(204);
  const { body: shown } = await owner.get(page).expect(200);
  assert.deepEqual(
    [shown.cheers, shown.cheered, shown.mine, shown.updates[0].text],
    [1, true, false, 'Day one'],
  );
  assert.equal((await request(app).get(`/api/projects/${id}/builds`)).body.inProgress.length, 1);
  assert.ok((await notificationsOf(other, id)).some((n) => n.type === 'cheer'));

  await other.delete(`/api/projects/${id}/build/updates/${update.id}`).expect(204);
  await request(app).get(page).expect(404);
  await other.delete(`/api/projects/${id}/build`).expect(204);
  assert.equal(await BuildCheer.count({ where: { build_id: buildId } }), 0);
});

test('combos keep their order and belong to one person', async () => {
  const [a, b, c] = [await createProject(owner), await createProject(owner), await createProject(owner)];
  await owner.post('/api/combos').send({ name: 'x' }).expect(400);
  const {
    body: { id },
  } = await owner.post('/api/combos').send({ name: 'Starter pack' }).expect(201);
  const listed = async (agent: Agent) =>
    body<{ id: number }[]>(await agent.get('/api/combos').expect(200)).some((x) => x.id === id);
  assert.deepEqual(
    [await listed(owner), await listed(other)],
    [true, false],
    'an empty combo is only listed for its owner',
  );
  for (const project of [a, b, c, a]) await owner.put(`/api/combos/${id}/projects/${project}`).expect(204);
  const ids = async () =>
    body<{ projects: ProjectCard[] }>(await request(app).get(`/api/combos/${id}`).expect(200)).projects.map(
      (p) => p.id,
    );
  assert.deepEqual(await ids(), [a, b, c]);

  await other.put(`/api/combos/${id}/projects/${a}`).expect(403);
  await other.put(`/api/combos/${id}`).send({ name: 'Taken over', projectIds: [] }).expect(403);
  await owner
    .put(`/api/combos/${id}`)
    .send({ name: 'Renamed', projectIds: [c, a, 99999] })
    .expect(204);
  assert.deepEqual(await ids(), [c, a]);
  assert.equal(
    body<{ id: number; has: boolean }[]>(await owner.get(`/api/me/combos?project=${a}`)).find(
      (x) => x.id === id,
    )?.has,
    true,
  );
  await owner.delete(`/api/projects/${c}`).expect(204);
  assert.deepEqual(await ids(), [a], 'removed projects disappear from combos');
  await owner.delete(`/api/combos/${id}`).expect(204);
  await request(app).get(`/api/combos/${id}`).expect(404);
});

test('quick search and similar projects', async () => {
  const a = await createProject(owner, { name: 'Zebra tracker', techIds: '[15,16,17]' });
  const b = await createProject(owner, { name: 'Zebra feeder', techIds: '[16,17]' });
  const found = body<{ projects: { name: string }[] }>(
    await request(app).get('/api/search?q=ZEBRA').expect(200),
  );
  assert.deepEqual(
    found.projects.map((p) => p.name),
    ['Zebra feeder', 'Zebra tracker'],
  );
  const people = (await request(app).get('/api/search?q=owner')).body.people;
  assert.deepEqual(Object.keys(people[0]).sort(), ['avatar', 'id', 'username']);
  assert.deepEqual(
    body<ProjectCard[]>(await request(app).get(`/api/projects/${a}/similar`).expect(200)).map((p) => p.id),
    [b],
  );
});

test('stamps and activity follow what a person did', async () => {
  const baker = await signup('baker1');
  const stamps = async () =>
    Object.fromEntries(
      body<{ stamps: Stamp[] }>(await request(app).get('/api/users/baker1')).stamps.map((s) => [
        s.id,
        s.earned,
      ]),
    );
  assert.ok(Object.values(await stamps()).every((earned) => !earned));
  const id = await createProject(owner, { levelId: 3 });
  await baker.post(`/api/projects/${id}/build`);
  await baker
    .put(`/api/projects/${id}/build`)
    .send({ status: 'done', repoUrl: 'https://example.com/x' })
    .expect(200);
  const after = await stamps();
  assert.ok(after['first-bite'] && after['extra-hot'] && !after.regular);
  const { activity } = (await request(app).get('/api/users/baker1')).body;
  assert.equal(activity[new Date().toISOString().slice(0, 10)], 2);
  assert.equal(longestStreak(['2026-03-01', '2026-02-27', '2026-02-28', '2026-03-05']), 3);
});

test('discussions: replies, notifications and who can delete', async () => {
  const id = await createProject(owner);
  const third = await signup('third1');
  const thread = (
    await other.post(`/api/projects/${id}/threads`).send({ topic: 'Question', body: 'How?' }).expect(201)
  ).body;
  const reply = (
    await third.post(`/api/threads/${thread.id}/comments`).send({ text: '<b>Like this</b>' }).expect(201)
  ).body;
  const {
    body: [loaded],
  } = await request(app).get(`/api/projects/${id}/threads`).expect(200);
  assert.equal(loaded.author.username, 'other1');
  assert.deepEqual(
    loaded.comments.map((c: { author: { username: string }; text: string }) => [c.author.username, c.text]),
    [['third1', '<b>Like this</b>']],
  );
  const texts = async (a: Agent) => (await notificationsOf(a, id)).map((n) => n.type);
  assert.deepEqual(await texts(owner), ['commentOnProject', 'thread']);
  assert.deepEqual(await texts(other), ['commentOnThread']);
  await other.delete(`/api/comments/${reply.id}`).expect(403);
  await owner.delete(`/api/comments/${reply.id}`).expect(204);
  await third.delete(`/api/threads/${thread.id}`).expect(403);
  await other.delete(`/api/threads/${thread.id}`).expect(204);
});

test('a public profile shows no private details', async () => {
  await owner.put('/api/me').field({ bio: 'Hello', birthdate: '1990-01-01', genderId: 1 }).expect(200);
  const { body: profile } = await request(app).get('/api/users/owner1').expect(200);
  assert.equal(profile.bio, 'Hello');
  for (const field of ['email', 'birthdate', 'password', 'genderId']) assert.ok(!(field in profile));
});

test('old draft-js comments become plain text', () => {
  const old = JSON.stringify({ blocks: [{ text: 'Hello' }, { text: 'there' }], entityMap: {} });
  assert.equal(draftToText(old), 'Hello\nthere');
  assert.equal(draftToText('{ not: json }'), null);
  assert.equal(draftToText('plain'), null);
});
