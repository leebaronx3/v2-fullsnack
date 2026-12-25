// What every form accepts. The server checks each request with these, and so does the demo that runs in the browser.
import { z } from 'zod';
import { MAX_STEPS } from './rules.ts';

export type Fields = Record<string, string>;
export type Checked<T> = { data: T } | { fields: Fields };

/** Checks a form and collects every problem at once, one message per field. */
export function check<S extends z.ZodType>(schema: S, input: unknown): Checked<z.output<S>> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return { data: result.data };
  const fields: Fields = {};
  for (const issue of result.error.issues) fields[String(issue.path[0] ?? 'form')] ??= issue.message;
  return { fields };
}

interface TextRules {
  min?: number;
  max: number;
  pattern?: [RegExp, string];
}

function text(label: string, { min = 1, max, pattern }: TextRules) {
  const base = z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .min(min, `${label} needs at least ${min} characters`)
    .max(max, `${label} can be up to ${max} characters`);
  return pattern ? base.regex(...pattern) : base;
}

/** An empty value becomes null. */
const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be up to ${max} characters`)
    .nullish()
    .transform((value) => value || null);

const isWebAddress = (value: string) => {
  const protocol = URL.canParse(value) ? new URL(value).protocol : '';
  return protocol === 'http:' || protocol === 'https:';
};

/** Only http(s): a "javascript:" link would run code in the browser of whoever clicks it. */
const optionalUrl = (label: string) =>
  optionalText(label, 255).refine(
    (value) => !value || isWebAddress(value),
    `${label} must start with http:// or https://`,
  );

/** A whole number from a form, where it arrives as text. An empty value becomes null. */
const optionalInteger = (label: string, max = 2 ** 31 - 1) =>
  z
    .union([z.string(), z.number()])
    .nullish()
    .transform((raw) => (raw === '' || raw === null || raw === undefined ? null : Number(raw)))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= max),
      `${label} must be a whole number between 1 and ${max}`,
    );

/** A list sent as JSON text inside a multipart form. */
const jsonList = <S extends z.ZodType>(items: S, message: string) =>
  z
    .string()
    .default('[]')
    .transform((raw, ctx): unknown => {
      try {
        return JSON.parse(raw);
      } catch {
        ctx.addIssue(message);
        return z.NEVER;
      }
    })
    .pipe(z.array(items, message));

const password = (label: string) =>
  text(label, {
    min: 8,
    max: 72,
    pattern: [/^(?=.*\d)(?=.*[a-zA-Z]).+$/, `${label} needs at least one letter and one number`],
  });

export const signupForm = z.object({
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

export const loginForm = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export const passwordForm = z.object({
  currentPassword: z.string().default(''),
  newPassword: password('New password'),
});

export const profileForm = z.object({
  bio: optionalText('Bio', 300),
  githubUrl: optionalUrl('GitHub link'),
  birthdate: z
    .union([z.literal(''), z.iso.date('Enter a full date')])
    .optional()
    .transform((value) => value || null)
    .refine((value) => !value || Date.parse(value) < Date.now(), 'Enter a date in the past'),
  genderId: optionalInteger('Gender'),
  occupationId: optionalInteger('Occupation'),
});

export const projectForm = z.object({
  name: text('Name', { min: 2, max: 30 }),
  description: optionalText('Description', 2000),
  githubUrl: optionalUrl('GitHub link'),
  levelId: optionalInteger('Level').refine((value) => value !== null, 'Level is required'),
  estimatedHours: optionalInteger('Hours', 1000),
  techIds: jsonList(z.int(), 'Pick technologies from the list')
    .transform((ids) => [...new Set(ids)])
    .refine((ids) => ids.length > 0, 'Pick at least one technology'),
  steps: jsonList(
    z.object({
      id: z.int().nullish(),
      title: z.string().trim().max(120, 'Each step can be up to 120 characters'),
    }),
    'The steps could not be read',
  )
    .transform((steps) => steps.filter((s) => s.title))
    .refine((steps) => steps.length <= MAX_STEPS, `A project can have up to ${MAX_STEPS} steps`),
  removePictures: jsonList(z.int(), 'The pictures could not be read'),
  removeAssets: z
    .string()
    .optional()
    .transform((value) => value === 'true'),
});

export const buildForm = z.object({
  status: z.enum(['building', 'done']).default('building'),
  repoUrl: optionalUrl('Code link'),
  demoUrl: optionalUrl('Live link'),
  note: optionalText('Note', 300),
});

export const updateForm = z.object({ text: text('Update', { max: 1000 }) });

export const comboForm = z.object({
  name: text('Name', { min: 2, max: 40 }),
  description: optionalText('Description', 300),
});

export const comboEditForm = comboForm.extend({ projectIds: z.array(z.int()) });

export const threadForm = z.object({
  topic: text('Topic', { min: 2, max: 75 }),
  body: optionalText('Details', 1000),
});

export const commentForm = z.object({ text: text('Reply', { max: 2000 }) });
