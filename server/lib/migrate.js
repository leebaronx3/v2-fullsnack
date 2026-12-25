const { DataTypes: T } = require('sequelize');
const models = require('../models');

const { db } = models;

const LOOKUPS = [
    [models.Gender, ['Female', 'Male', 'Other']],
    [models.Occupation, ['Student', 'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'Designer', 'QA Engineer', 'Other']],
    [models.DifficultyLevel, ['Easy', 'Medium', 'Hard']],
    [models.Tech, ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Vue', 'Angular', 'Node.js', 'Express', 'Python', 'Flask',
        'C#', '.NET', 'Java', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'WebSockets', 'Docker']]
];

const NOTIFICATION_TYPES = [
    [1, 'thread', 'started a discussion on your project'],
    [2, 'like', 'liked your project'],
    [3, 'commentOnProject', 'replied in a discussion on your project'],
    [4, 'commentOnThread', 'replied to your discussion'],
    [5, 'buildStarted', 'started building your project'],
    [6, 'buildFinished', 'finished building your project'],
    [7, 'cheer', 'cheered for your build']
];

// Version 1 stored comments as draft-js JSON. Returns the plain text, or null if it isn't that format.
function draftToText(value) {
    if (!value || value[0] !== '{') return null;
    try {
        const { blocks } = JSON.parse(value);
        if (!Array.isArray(blocks) || !blocks.every(b => typeof b.text === 'string')) return null;
        return blocks.map(b => b.text).join('\n').trim() || '(empty comment)';
    } catch {
        return null;
    }
}

// Brings an empty database, or one from version 1, up to date. Safe to run again.
// Only adds or widens: no table or column is dropped.
async function migrate() {
    const qi = db.getQueryInterface();
    await db.sync();

    const addMissing = async (table, columns) => {
        const existing = await qi.describeTable(table);
        for (const [name, spec] of Object.entries(columns)) {
            if (!existing[name]) await qi.addColumn(table, name, spec);
        }
    };
    await addMissing('users', {
        bio: { type: T.STRING(300) },
        github_url: { type: T.STRING(255) },
        session_version: { type: T.INTEGER, allowNull: false, defaultValue: 0 }
    });
    await addMissing('projects', { estimated_hours: { type: T.INTEGER } });
    await addMissing('build_steps', { done_at: { type: T.DATE } });

    // SQLite does not enforce lengths, and changing a column there rebuilds the whole table.
    if (db.getDialect() === 'mysql') {
        await qi.changeColumn('projects', 'description', { type: T.STRING(2000), allowNull: true });
        await qi.changeColumn('comments', 'text', { type: T.STRING(2000), allowNull: false });
    }

    for (const [Model, names] of LOOKUPS) {
        if (await Model.count() === 0) await Model.bulkCreate(names.map(name => ({ name })));
    }
    for (const [id, name, text] of NOTIFICATION_TYPES) {
        if (!await models.NotificationType.findByPk(id)) await models.NotificationType.create({ id, name, text });
    }

    for (const comment of await models.Comment.findAll()) {
        const text = draftToText(comment.text);
        if (text) await comment.update({ text });
    }
}

module.exports = migrate;
module.exports.draftToText = draftToText;
