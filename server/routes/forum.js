const router = require('express').Router();
const { db, Thread, Comment, Project, User } = require('../models');
const { HttpError, route, idParam } = require('../lib/http');
const { requireUser } = require('../lib/auth');
const { Validator } = require('../lib/validate');
const { AUTHOR, person } = require('../lib/serialize');
const { notify } = require('../lib/notify');
const { findVisible } = require('./projects');

// A new object each time: Sequelize writes to it, so sharing one between two joins breaks the query on MySQL.
const author = () => ({ model: User, as: 'user', attributes: AUTHOR });
const commentJson = c => ({ id: c.id, text: c.text, createdAt: c.timestamp, author: person(c.user) });
const threadJson = t => ({
    id: t.id, topic: t.topic, body: t.body, createdAt: t.timestamp, author: person(t.user), comments: t.comments.map(commentJson)
});

router.get('/projects/:id/threads', route(async (req, res) => {
    const project = await findVisible(req);
    const threads = await Thread.findAll({
        where: { project_id: project.id },
        include: [author(), { model: Comment, as: 'comments', include: [author()] }],
        order: [['timestamp', 'DESC'], ['id', 'DESC'], ['comments', 'timestamp', 'ASC'], ['comments', 'id', 'ASC']]
    });
    res.json(threads.map(threadJson));
}));

router.post('/projects/:id/threads', requireUser, route(async (req, res) => {
    const project = await findVisible(req);
    const values = new Validator(req.body)
        .text('topic', { label: 'Topic', min: 2, max: 75 })
        .text('body', { label: 'Details', max: 1000 })
        .result();
    const thread = await Thread.create({ ...values, project_id: project.id, user_id: req.user.id });
    await notify('thread', { actorId: req.user.id, userId: project.user_id, projectId: project.id });
    thread.user = req.user;
    thread.comments = [];
    res.status(201).json(threadJson(thread));
}));

async function findThread(id) {
    const thread = await Thread.findByPk(id, { include: [{ model: Project, as: 'project', where: { is_visible: 1 } }] });
    if (!thread) throw new HttpError(404, 'This discussion was deleted');
    return thread;
}

router.post('/threads/:threadId/comments', requireUser, route(async (req, res) => {
    const thread = await findThread(idParam(req, 'threadId'));
    const { text } = new Validator(req.body).text('text', { label: 'Reply', min: 1, max: 2000 }).result();
    const comment = await Comment.create({ text, thread_id: thread.id, user_id: req.user.id });

    const about = { actorId: req.user.id, projectId: thread.project_id };
    await notify('commentOnThread', { ...about, userId: thread.user_id });
    // One notification is enough when the project owner also opened the discussion.
    if (thread.project.user_id !== thread.user_id) await notify('commentOnProject', { ...about, userId: thread.project.user_id });

    comment.user = req.user;
    res.status(201).json(commentJson(comment));
}));

// The author can delete their own words, and the project's owner can moderate its discussion.
const requireAuthorOrOwner = (req, item, thread) => {
    if (![item.user_id, thread.project.user_id].includes(req.user.id)) throw new HttpError(403, 'You can only delete your own messages');
};

router.delete('/threads/:threadId', requireUser, route(async (req, res) => {
    const thread = await findThread(idParam(req, 'threadId'));
    requireAuthorOrOwner(req, thread, thread);
    await db.transaction(async transaction => {
        await Comment.destroy({ where: { thread_id: thread.id }, transaction });
        await thread.destroy({ transaction });
    });
    res.status(204).end();
}));

router.delete('/comments/:commentId', requireUser, route(async (req, res) => {
    const comment = await Comment.findByPk(idParam(req, 'commentId'));
    if (!comment) throw new HttpError(404, 'This reply was already deleted');
    requireAuthorOrOwner(req, comment, await findThread(comment.thread_id));
    await comment.destroy();
    res.status(204).end();
}));

module.exports = router;
