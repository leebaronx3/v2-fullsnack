import bcrypt from 'bcryptjs';
import { type Response, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Account } from '../../shared/api.ts';
import { endSession, startSession } from '../lib/auth.ts';
import { currentUser, HttpError } from '../lib/http.ts';
import { person } from '../lib/serialize.ts';
import { invalid, parse, password, text } from '../lib/validate.ts';
import { User } from '../models/index.ts';

const router = Router();
const ROUNDS = 10;
// Compared against when the username doesn't exist, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', ROUNDS);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 20),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: () => {
    throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');
  },
});

const signupForm = z.object({
  username: text('Username', {
    min: 4,
    max: 12,
    pattern: [/^[a-zA-Z0-9]+$/, 'Username can only have letters and numbers'],
  }),
  email: text('Email', {
    max: 50,
    pattern: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a full email address, like name@example.com'],
  }).toLowerCase(),
  password: password('Password'),
});
const loginForm = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});
const passwordForm = z.object({
  currentPassword: z.string().default(''),
  newPassword: password('New password'),
});

export const account = (user: User): Account => ({
  ...person(user),
  email: user.email,
  birthdate: user.birthdate ?? null,
  genderId: user.gender_id ?? null,
  occupationId: user.occupation_id ?? null,
  bio: user.bio ?? null,
  githubUrl: user.github_url ?? null,
});

router.get('/me', (req, res: Response<Account | null>) => {
  res.json(req.user ? account(req.user) : null);
});

router.post('/signup', limiter, async (req, res: Response<Account>) => {
  const form = parse(signupForm, req.body);
  const [sameName, sameEmail] = await Promise.all([
    User.findOne({ where: { username: form.username } }),
    User.findOne({ where: { email: form.email } }),
  ]);
  if (sameName || sameEmail) {
    throw invalid({
      ...(sameName && { username: 'That username is taken' }),
      ...(sameEmail && { email: 'There is already an account with this email' }),
    });
  }
  const user = await User.create({ ...form, password: await bcrypt.hash(form.password, ROUNDS) });
  startSession(res, user);
  res.status(201).json(account(user));
});

router.post('/login', limiter, async (req, res: Response<Account>) => {
  const form = loginForm.safeParse(req.body);
  if (!form.success) throw new HttpError(400, 'Enter your username and password');
  const user = await User.findOne({ where: { username: form.data.username } });
  const match = await bcrypt.compare(form.data.password, user?.password ?? DUMMY_HASH);
  if (!user?.is_active || !match) throw new HttpError(401, 'Wrong username or password');
  startSession(res, user);
  res.json(account(user));
});

router.post('/logout', (_req, res) => {
  endSession(res);
  res.status(204).end();
});

// Also signs out every other device.
router.put('/password', limiter, async (req, res) => {
  const user = currentUser(req);
  const { currentPassword, newPassword } = parse(passwordForm, req.body);
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw invalid({ currentPassword: 'That is not your current password' });
  }
  await user.update({
    password: await bcrypt.hash(newPassword, ROUNDS),
    session_version: user.session_version + 1,
  });
  startSession(res, user);
  res.status(204).end();
});

export default router;
