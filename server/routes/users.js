const router = require('express').Router();
const { User, Occupation, Project, Build } = require('../models');
const { HttpError, route } = require('../lib/http');
const { cards } = require('../lib/serialize');
const { statsFor } = require('../lib/stats');

// Public profile. Email, birthdate and gender are private and never included.
router.get('/:username', route(async (req, res) => {
    const user = await User.findOne({
        where: { username: req.params.username, is_active: 1 }, include: [{ model: Occupation, as: 'occupation' }]
    });
    if (!user) throw new HttpError(404, 'There is no one here with that username');
    const [stats, projects, builds] = await Promise.all([
        statsFor(user.id),
        Project.findAll({ attributes: ['id'], where: { user_id: user.id, is_visible: 1 }, order: [['timestamp', 'DESC']] }),
        Build.findAll({
            where: { user_id: user.id, status: 'done' }, order: [['finished_at', 'DESC']],
            include: [{ model: Project, as: 'project', attributes: ['id', 'name'], where: { is_visible: 1 } }]
        })
    ]);
    res.json({
        id: user.id, username: user.username, avatar: user.profile_img, bio: user.bio, githubUrl: user.github_url,
        occupation: user.occupation?.name || null,
        ...stats,
        projects: await cards(projects.map(p => p.id), req.user),
        builds: builds.map(b => ({
            id: b.id, project: { id: b.project.id, name: b.project.name },
            repoUrl: b.repo_url, demoUrl: b.demo_url, note: b.note, finishedAt: b.finished_at
        }))
    });
}));

module.exports = router;
