const jwt = require('jsonwebtoken');
const session = require('../config/session');
const { User } = require('../models');
const { HttpError, route } = require('./http');

const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: session.secure, path: '/' };

function startSession(res, user) {
    const token = jwt.sign({ v: user.session_version }, session.secret, {
        subject: String(user.id), expiresIn: session.maxAgeMs / 1000, algorithm: 'HS256'
    });
    res.cookie(session.cookieName, token, { ...cookieOptions, maxAge: session.maxAgeMs });
}

const endSession = res => res.clearCookie(session.cookieName, cookieOptions);

// Sets req.user when the signed session cookie is valid. Never trusts a user id sent by the client.
const loadUser = route(async (req, res, next) => {
    const token = req.cookies[session.cookieName];
    if (token) {
        let payload;
        try { payload = jwt.verify(token, session.secret, { algorithms: ['HS256'] }); } catch { /* expired or forged */ }
        const user = payload && await User.findByPk(Number(payload.sub));
        if (user && user.is_active && user.session_version === payload.v) req.user = user;
    }
    next();
});

const requireUser = (req, res, next) => next(req.user ? undefined : new HttpError(401, 'Sign in to do this'));

module.exports = { startSession, endSession, loadUser, requireUser };
