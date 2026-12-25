const { Notification } = require('../models');

const TYPES = { thread: 1, like: 2, commentOnProject: 3, commentOnThread: 4, buildStarted: 5, buildFinished: 6, cheer: 7 };

const ONCE = new Set(['like', 'buildStarted', 'buildFinished', 'cheer']);

// Created by the server as part of the action itself, so they can't be forged from the browser.
async function notify(type, { actorId, userId, projectId }) {
    if (actorId === userId) return;
    const row = { type_id: TYPES[type], acted_user_id: actorId, notified_user_id: userId, project_id: projectId };
    // Liking, unliking and liking again should not pile up.
    if (ONCE.has(type)) {
        if (await Notification.findOne({ where: row })) return;
    }
    await Notification.create(row);
}

module.exports = { notify, TYPES };
