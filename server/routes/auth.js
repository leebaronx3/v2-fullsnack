const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const { User } = require('../models');
const { HttpError, route } = require('../lib/http');
const { startSession, endSession, requireUser } = require('../lib/auth');
const { Validator, passwordRule } = require('../lib/validate');

const ROUNDS = 10;
// Compared against when the username doesn't exist, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', ROUNDS);

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT || 20),
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => next(new HttpError(429, 'Too many attempts. Try again in 15 minutes.'))
});

const account = user => ({
    id: user.id,
    username: user.username,
    email: user.email,
    avatar: user.profile_img,
    birthdate: user.birthdate,
    genderId: user.gender_id,
    occupationId: user.occupation_id,
    bio: user.bio,
    githubUrl: user.github_url
});

router.get('/me', (req, res) => res.json(req.user ? account(req.user) : null));

router.post('/signup', limiter, route(async (req, res) => {
    const form = new Validator(req.body)
        .text('username', { label: 'Username', min: 4, max: 12, pattern: /^[a-zA-Z0-9]+$/, message: 'Username can only have letters and numbers' })
        .text('email', { label: 'Email', min: 1, max: 50, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, message: 'Enter a full email address, like name@example.com' })
        .text('password', { label: 'Password', ...passwordRule });
    const { username, password } = form.result();
    const email = form.values.email.toLowerCase();
    if (await User.findOne({ where: { username } })) form.fail('username', 'That username is taken');
    if (await User.findOne({ where: { email } })) form.fail('email', 'There is already an account with this email');
    form.result();

    const user = await User.create({ username, email, password: await bcrypt.hash(password, ROUNDS) });
    startSession(res, user);
    res.status(201).json(account(user));
}));

router.post('/login', limiter, route(async (req, res) => {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') throw new HttpError(400, 'Enter your username and password');
    const user = await User.findOne({ where: { username: username.trim() } });
    const match = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !match || !user.is_active) throw new HttpError(401, 'Wrong username or password');
    startSession(res, user);
    res.json(account(user));
}));

router.post('/logout', (req, res) => {
    endSession(res);
    res.status(204).end();
});

// Also signs out every other device.
router.put('/password', requireUser, limiter, route(async (req, res) => {
    const form = new Validator(req.body).text('newPassword', { label: 'New password', ...passwordRule });
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    if (!await bcrypt.compare(current, req.user.password)) form.fail('currentPassword', 'That is not your current password');
    const { newPassword } = form.result();
    await req.user.update({
        password: await bcrypt.hash(newPassword, ROUNDS), session_version: req.user.session_version + 1
    });
    startSession(res, req.user);
    res.status(204).end();
}));

module.exports = router;
module.exports.account = account;
