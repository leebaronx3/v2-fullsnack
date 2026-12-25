process.env.NODE_ENV = 'test';
process.env.SQLITE_FILE = ':memory:';
// TEST_DB_NAME runs the same tests on an empty MySQL database.
process.env.DB_NAME = process.env.TEST_DB_NAME || '';
process.env.AUTH_RATE_LIMIT = '1000';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const request = require('supertest');
const app = require('../app');
const m = require('../models');
const migrate = require('../lib/migrate');
const { FILES_DIR } = require('../lib/uploads');

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const filesBefore = new Set(fs.readdirSync(FILES_DIR));
const newFiles = () => fs.readdirSync(FILES_DIR).filter(f => !filesBefore.has(f));

let owner, other;
const signup = async username => {
    const agent = request.agent(app);
    await agent.post('/api/auth/signup').send({ username, email: `${username}@example.com`, password: 'secret123' }).expect(201);
    return agent;
};
const createProject = async (agent, fields = {}) => {
    const body = { name: 'Test project', levelId: 1, techIds: '[1,2]', steps: '[{"title":"One"},{"title":"Two"}]', ...fields };
    const res = await agent.post('/api/projects').field(body).expect(201);
    return res.body.id;
};
const project = async (id, agent = request(app)) => (await agent.get(`/api/projects/${id}`).expect(200)).body;

before(async () => {
    await migrate();
    owner = await signup('owner1');
    other = await signup('other1');
});
after(async () => {
    newFiles().forEach(f => fs.unlinkSync(`${FILES_DIR}/${f}`));
    await m.db.close();
});

test('sign up reports every problem at once', async () => {
    const res = await request(app).post('/api/auth/signup').send({ username: 'a!', email: 'nope', password: 'short' }).expect(400);
    assert.deepEqual(Object.keys(res.body.fields).sort(), ['email', 'password', 'username']);
});

test('a username or email can only be used once', async () => {
    const res = await request(app).post('/api/auth/signup').send({ username: 'owner1', email: 'OWNER1@example.com', password: 'secret123' }).expect(400);
    assert.ok(res.body.fields.username && res.body.fields.email);
});

test('a session cookie cannot be made up', async () => {
    for (const cookie of ['fsCookie=1', 'fsSession=1', 'fsSession=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidiI6MH0.']) {
        const res = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200);
        assert.equal(res.body, null);
    }
});

test('wrong password and unknown user get the same answer', async () => {
    const a = await request(app).post('/api/auth/login').send({ username: 'owner1', password: 'wrong1234' }).expect(401);
    const b = await request(app).post('/api/auth/login').send({ username: 'nobody', password: 'wrong1234' }).expect(401);
    assert.deepEqual(a.body, b.body);
});

test('changing the password signs out other devices', async () => {
    const first = await signup('devices1');
    const second = request.agent(app);
    await second.post('/api/auth/login').send({ username: 'devices1', password: 'secret123' }).expect(200);
    await first.put('/api/auth/password').send({ currentPassword: 'wrong', newPassword: 'another123' }).expect(400);
    await first.put('/api/auth/password').send({ currentPassword: 'secret123', newPassword: 'another123' }).expect(204);
    assert.equal((await first.get('/api/auth/me')).body.username, 'devices1');
    assert.equal((await second.get('/api/auth/me')).body, null);
});

test('publishing needs an account and valid fields', async () => {
    await request(app).post('/api/projects').field({ name: 'x' }).expect(401);
    const res = await owner.post('/api/projects').field({ name: 'x', githubUrl: 'javascript:alert(1)', techIds: '[999]' }).expect(400);
    assert.deepEqual(Object.keys(res.body.fields).sort(), ['githubUrl', 'levelId', 'name', 'techIds']);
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
    await owner.post('/api/projects').field(base).attach('pictures', Buffer.from('<script>'), 'fake.png').expect(400);
    await owner.post('/api/projects').field({ ...base, name: '' }).attach('pictures', PNG, 'real.png').expect(400);
    assert.equal(newFiles().length, start, 'rejected uploads are deleted');

    const { body: { id } } = await owner.post('/api/projects').field(base).attach('pictures', PNG, 'real.png').expect(201);
    const { pictures: [picture] } = await project(id);
    await request(app).get(`/public/${picture.src}`).expect(200);
    await owner.put(`/api/projects/${id}`).field({ ...base, removePictures: JSON.stringify([picture.id]) }).expect(200);
    assert.equal((await project(id)).pictures.length, 0);
    await request(app).get(`/public/${picture.src}`).expect(404);
});

test('assets can be uploaded, downloaded and removed', async () => {
    const base = { name: 'With assets', levelId: 1, techIds: '[1]' };
    const { body: { id } } = await owner.post('/api/projects').field(base).attach('assets', Buffer.from('zip'), 'kit.zip').expect(201);
    const res = await request(app).get(`/api/projects/${id}/assets`).expect(200);
    assert.match(res.headers['content-disposition'], /With assets assets\.zip/);
    await owner.put(`/api/projects/${id}`).field({ ...base, removeAssets: 'true' }).expect(200);
    await request(app).get(`/api/projects/${id}/assets`).expect(404);
});

test('search and filters', async () => {
    const id = await createProject(owner, { name: '100% Findable', techIds: '[3,4]', levelId: 3 });
    const ids = async query => (await request(app).get(`/api/projects?${query}`).expect(200)).body.items.map(p => p.id);
    assert.deepEqual(await ids('search=100%25%20find'), [id]);
    assert.deepEqual(await ids('techs=3,4'), [id]);
    assert.deepEqual(await ids('techs=3,5'), []);
    assert.deepEqual(await ids('levels=3'), [id]);
    for (const sort of ['likes', 'builds', 'quickest', 'constructor', "1;DROP TABLE users"]) assert.ok((await ids(`sort=${encodeURIComponent(sort)}`)).length);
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
    const { items } = (await owner.get('/api/me/notifications').expect(200)).body;
    assert.equal(items.filter(n => n.project.id === id).length, 1);
    await owner.post('/api/me/notifications/read').expect(204);
    assert.equal((await owner.get('/api/me/notifications')).body.unread, 0);
});

test('a build goes from start to finish', async () => {
    const id = await createProject(owner);
    const [one, two] = (await project(id)).steps;
    await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(404);
    await other.post(`/api/projects/${id}/build`).expect(201);
    await other.post(`/api/projects/${id}/build`).expect(200);
    await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(204);
    await other.put(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
    await other.delete(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
    assert.deepEqual((await project(id, other)).myBuild.doneSteps, [one.id]);

    await other.put(`/api/projects/${id}/build`).send({ status: 'done' }).expect(400);
    await other.put(`/api/projects/${id}/build`).send({ status: 'done', repoUrl: 'https://example.com/x' }).expect(200);
    const { body } = await request(app).get(`/api/projects/${id}/builds`).expect(200);
    assert.equal(body.finished[0].user.username, 'other1');
    assert.equal((await other.get('/api/me/shelf').expect(200)).body.builds[0].stepsDone, 1);
    assert.equal((await request(app).get('/api/users/other1').expect(200)).body.builds.length, 1);
});

test('editing steps keeps the progress of people who are building', async () => {
    const id = await createProject(owner);
    const [one, two] = (await project(id)).steps;
    await other.post(`/api/projects/${id}/build`);
    await other.put(`/api/projects/${id}/build/steps/${one.id}`).expect(204);
    await other.put(`/api/projects/${id}/build/steps/${two.id}`).expect(204);
    const steps = JSON.stringify([{ title: 'New first' }, { id: one.id, title: 'Renamed' }]);
    await owner.put(`/api/projects/${id}`).field({ name: 'Edited', levelId: 1, techIds: '[1]', steps }).expect(200);
    const after = await project(id, other);
    assert.deepEqual(after.steps.map(s => s.title), ['New first', 'Renamed']);
    assert.deepEqual(after.myBuild.doneSteps, [one.id]);
});

test('discussions: replies, notifications and who can delete', async () => {
    const id = await createProject(owner);
    const third = await signup('third1');
    const thread = (await other.post(`/api/projects/${id}/threads`).send({ topic: 'Question', body: 'How?' }).expect(201)).body;
    const reply = (await third.post(`/api/threads/${thread.id}/comments`).send({ text: '<b>Like this</b>' }).expect(201)).body;
    const { body: [loaded] } = await request(app).get(`/api/projects/${id}/threads`).expect(200);
    assert.equal(loaded.author.username, 'other1');
    assert.deepEqual(loaded.comments.map(c => [c.author.username, c.text]), [['third1', '<b>Like this</b>']]);
    const texts = async a => (await a.get('/api/me/notifications')).body.items.filter(n => n.project.id === id).map(n => n.type);
    assert.deepEqual(await texts(owner), ['commentOnProject', 'thread']);
    assert.deepEqual(await texts(other), ['commentOnThread']);
    await other.delete(`/api/comments/${reply.id}`).expect(403);
    await owner.delete(`/api/comments/${reply.id}`).expect(204);
    await third.delete(`/api/threads/${thread.id}`).expect(403);
    await other.delete(`/api/threads/${thread.id}`).expect(204);
});

test('a public profile shows no private details', async () => {
    await owner.put('/api/me').field({ bio: 'Hello', birthdate: '1990-01-01', genderId: 1 }).expect(200);
    const { body } = await request(app).get('/api/users/owner1').expect(200);
    assert.equal(body.bio, 'Hello');
    for (const field of ['email', 'birthdate', 'password', 'genderId']) assert.ok(!(field in body));
});

test('old draft-js comments become plain text', () => {
    const old = JSON.stringify({ blocks: [{ text: 'Hello' }, { text: 'there' }], entityMap: {} });
    assert.equal(migrate.draftToText(old), 'Hello\nthere');
    assert.equal(migrate.draftToText('{ not: json }'), null);
    assert.equal(migrate.draftToText('plain'), null);
});
