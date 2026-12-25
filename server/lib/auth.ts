import type { CookieOptions, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { session } from '../config/session.ts';
import { User } from '../models/index.ts';
import { currentUser } from './http.ts';

const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: session.secure, path: '/' };

export function startSession(res: Response, user: User): void {
  const token = jwt.sign({ v: user.session_version }, session.secret, {
    subject: String(user.id),
    expiresIn: session.maxAgeMs / 1000,
    algorithm: 'HS256',
  });
  res.cookie(session.cookieName, token, { ...cookieOptions, maxAge: session.maxAgeMs });
}

export function endSession(res: Response): void {
  res.clearCookie(session.cookieName, cookieOptions);
}

function readToken(token: unknown): jwt.JwtPayload | null {
  if (typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, session.secret, { algorithms: ['HS256'] });
    return typeof payload === 'string' ? null : payload;
  } catch {
    return null; // expired or forged
  }
}

/** Sets req.user when the signed session cookie is valid. Never trusts a user id sent by the client. */
export const loadUser: RequestHandler = async (req, _res, next) => {
  const payload = readToken(req.cookies[session.cookieName]);
  const user = payload && (await User.findByPk(Number(payload.sub)));
  if (user?.is_active && user.session_version === payload?.v) req.user = user;
  next();
};

/** For routes that must refuse strangers before doing any work, such as storing an upload. */
export const requireUser: RequestHandler = (req, _res, next) => {
  currentUser(req);
  next();
};
