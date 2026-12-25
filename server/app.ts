import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import logger from 'morgan';
import multer from 'multer';
import { UniqueConstraintError } from 'sequelize';

import type { ApiProblem } from '../shared/api.ts';
import { loadUser } from './lib/auth.ts';
import { HttpError } from './lib/http.ts';
import { discardUploads, FILES_DIR } from './lib/uploads.ts';
import auth from './routes/auth.ts';
import builds from './routes/builds.ts';
import cheers from './routes/cheers.ts';
import combos from './routes/combos.ts';
import forum from './routes/forum.ts';
import lookups from './routes/lookups.ts';
import me from './routes/me.ts';
import projects from './routes/projects.ts';
import search from './routes/search.ts';
import users from './routes/users.ts';

const app = express();
const origins = (process.env.CLIENT_ORIGINS || 'http://localhost:3000').split(',').map((o) => o.trim());

// Number of proxies in front of the server. Needed for rate limiting by the visitor's real address.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: origins, credentials: true }));
if (process.env.NODE_ENV !== 'test') app.use(logger('dev'));

app.use('/public/files', express.static(FILES_DIR, { maxAge: '7d' }));
app.use('/public', express.static(path.join(import.meta.dirname, 'public'), { maxAge: '7d' }));

app.use('/api', express.json({ limit: '100kb' }), cookieParser(), loadUser);
app.use('/api/lookups', lookups);
app.use('/api/auth', auth);
app.use('/api/users', users);
app.use('/api/me', me);
app.use('/api/projects', projects, builds);
app.use('/api/builds', cheers);
app.use('/api/combos', combos);
app.use('/api/search', search);
app.use('/api', forum);

app.use(() => {
  throw new HttpError(404, 'Not found');
});

function problem(err: unknown): { status: number; body: ApiProblem } {
  if (err instanceof HttpError)
    return { status: err.status, body: { message: err.message, fields: err.fields } };
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    return {
      status: 400,
      body: { message: tooBig ? 'Files can be up to 20 MB' : 'Too many files, or an unexpected file' },
    };
  }
  if (err instanceof UniqueConstraintError) return { status: 409, body: { message: 'That already exists' } };
  // Errors from Express itself, such as a body that is not valid JSON.
  const status = err instanceof Error && 'status' in err ? Number(err.status) : 500;
  if (status >= 400 && status < 500) return { status, body: { message: 'The request could not be read' } };
  console.error(err);
  return { status: 500, body: { message: 'Something went wrong on the server. Try again in a moment.' } };
}

const onError: ErrorRequestHandler = async (err, req, res, next) => {
  // A rejected form must not leave its files behind.
  await discardUploads(req);
  if (res.headersSent) return next(err);
  const { status, body } = problem(err);
  res.status(status).json(body);
};
app.use(onError);

export default app;
