const { Build, BuildStep } = require('../models');

const buildJson = build => ({
    id: build.id,
    status: build.status,
    repoUrl: build.repo_url,
    demoUrl: build.demo_url,
    note: build.note,
    startedAt: build.started_at,
    finishedAt: build.finished_at,
    doneSteps: build.doneSteps.map(s => s.step_id)
});

async function buildFor(userId, projectId) {
    const build = await Build.findOne({
        where: { user_id: userId, project_id: projectId }, include: [{ model: BuildStep, as: 'doneSteps' }]
    });
    return build && buildJson(build);
}

module.exports = { buildFor };
