if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production');
}

export const session = {
  secret: process.env.SESSION_SECRET || 'local-development-only',
  cookieName: 'fsSession',
  maxAgeMs: 7 * 24 * 60 * 60 * 1000,
  secure: process.env.COOKIE_SECURE === 'true',
};
