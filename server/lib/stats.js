const { Op } = require('sequelize');
const {
    Build, BuildStep, BuildUpdate, BuildCheer, Comment, DifficultyLevel, Project, ProjectTech, Thread
} = require('../models');

const DAY = 24 * 60 * 60 * 1000;
const WEEKS = 26;
const dayOf = date => new Date(date).toISOString().slice(0, 10);

// The longest run of days in a row. Days are "YYYY-MM-DD".
function longestStreak(days) {
    let best = 0;
    let run = 0;
    let previous = null;
    for (const day of [...days].sort()) {
        const time = Date.parse(day);
        run = previous !== null && time - previous === DAY ? run + 1 : 1;
        best = Math.max(best, run);
        previous = time;
    }
    return best;
}

// Stamps are worked out from what is in the database, so they are always right and nothing needs syncing.
const STAMPS = [
    ['first-bite', 'First bite', 'Finish a build', s => [s.finished, 1]],
    ['regular', 'Regular', 'Finish 5 builds', s => [s.finished, 5]],
    ['extra-hot', 'Extra hot', 'Finish a hard project', s => [s.hard, 1]],
    ['mixed-bag', 'Mixed bag', 'Finish builds with 6 different technologies', s => [s.techs, 6]],
    ['open-kitchen', 'Open kitchen', 'Write 5 journal updates', s => [s.updates, 5]],
    ['week-long', 'Seven-day snacker', 'Be active 7 days in a row', s => [s.streak, 7]],
    ['chef', 'Chef', 'Publish a project someone else finishes', s => [s.cooked, 1]],
    ['good-company', 'Good company', 'Reply in 10 discussions', s => [s.replies, 10]],
    ['crowd-pleaser', 'Crowd-pleaser', 'Get 10 cheers', s => [s.cheers, 10]]
];

async function statsFor(userId) {
    const [builds, projects, threads, comments] = await Promise.all([
        Build.findAll({ where: { user_id: userId }, raw: true }),
        Project.findAll({ attributes: ['id', 'timestamp'], where: { user_id: userId, is_visible: 1 }, raw: true }),
        Thread.findAll({ attributes: ['timestamp'], where: { user_id: userId }, raw: true }),
        Comment.findAll({ attributes: ['timestamp', 'thread_id'], where: { user_id: userId }, raw: true })
    ]);
    const buildIds = builds.map(b => b.id);
    const done = builds.filter(b => b.status === 'done');
    const doneProjects = done.map(b => b.project_id);
    const hardLevel = await DifficultyLevel.findOne({ where: { name: 'Hard' } });
    const [updates, steps, cheers, techs, hard, cooked] = await Promise.all([
        BuildUpdate.findAll({ attributes: ['timestamp'], where: { build_id: buildIds }, raw: true }),
        BuildStep.findAll({ attributes: ['done_at'], where: { build_id: buildIds, done_at: { [Op.ne]: null } }, raw: true }),
        BuildCheer.count({ where: { build_id: buildIds } }),
        ProjectTech.count({ distinct: true, col: 'tech_id', where: { project_id: doneProjects } }),
        hardLevel ? Project.count({ where: { id: doneProjects, difficulty_level_id: hardLevel.id } }) : 0,
        Build.count({ where: { project_id: projects.map(p => p.id), status: 'done', user_id: { [Op.ne]: userId } } })
    ]);

    const events = [
        ...builds.map(b => b.started_at), ...done.map(b => b.finished_at), ...projects.map(p => p.timestamp),
        ...threads.map(t => t.timestamp), ...comments.map(c => c.timestamp),
        ...updates.map(u => u.timestamp), ...steps.map(s => s.done_at)
    ].filter(Boolean).map(dayOf);
    const since = dayOf(Date.now() - WEEKS * 7 * DAY);
    const activity = {};
    for (const day of events) if (day >= since) activity[day] = (activity[day] || 0) + 1;

    const totals = {
        finished: done.length, hard, techs, cooked, cheers, updates: updates.length,
        streak: longestStreak(new Set(events)), replies: new Set(comments.map(c => c.thread_id)).size
    };
    return {
        activity,
        stamps: STAMPS.map(([id, name, how, progress]) => {
            const [value, goal] = progress(totals);
            return { id, name, how, value: Math.min(value, goal), goal, earned: value >= goal };
        })
    };
}

module.exports = { statsFor, longestStreak };
