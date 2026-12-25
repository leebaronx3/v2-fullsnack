import type { Request } from 'express';
import type { User } from '../models/index.ts';

declare global {
  namespace Express {
    interface Request {
      /** Set by loadUser when the session cookie is valid. */
      user?: User;
    }
  }
}

export class HttpError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function idParam(req: Request, name: string): number {
  const value = Number(req.params[name]);
  if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(404, 'Not found');
  return value;
}

/** The signed-in user. Answers 401 when there is none, so a route can't forget to check. */
export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, 'Sign in to do this');
  return req.user;
}
