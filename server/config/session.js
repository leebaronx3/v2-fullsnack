const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && !process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET must be set in production');
}

module.exports = {
    secret: process.env.SESSION_SECRET || 'local-development-only',
    cookieName: 'fsSession',
    maxAgeMs: 7 * 24 * 60 * 60 * 1000,
    secure: process.env.COOKIE_SECURE === 'true'
};
