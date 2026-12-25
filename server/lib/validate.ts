import { z } from 'zod';
import { HttpError } from './http.ts';

type Fields = Record<string, string>;

export const invalid = (fields: Fields) => new HttpError(400, 'Some fields need fixing', fields);

/** Checks a form and reports every problem at once, one message per field. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const fields: Fields = {};
  for (const issue of result.error.issues) fields[String(issue.path[0] ?? 'form')] ??= issue.message;
  throw invalid(fields);
}

interface TextRules {
  min?: number;
  max: number;
  pattern?: [RegExp, string];
}

export function text(label: string, { min = 1, max, pattern }: TextRules) {
  const base = z
    .string(`${label} is required`)
    .trim()
    .min(1, `${label} is required`)
    .min(min, `${label} needs at least ${min} characters`)
    .max(max, `${label} can be up to ${max} characters`);
  return pattern ? base.regex(...pattern) : base;
}

/** An empty value becomes null. */
export const optionalText = (label: string, max: number) =>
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
export const optionalUrl = (label: string) =>
  optionalText(label, 255).refine(
    (value) => !value || isWebAddress(value),
    `${label} must start with http:// or https://`,
  );

/** A whole number from a form, where it arrives as text. An empty value becomes null. */
export const optionalInteger = (label: string, max = 2 ** 31 - 1) =>
  z
    .union([z.string(), z.number()])
    .nullish()
    .transform((raw) => (raw === '' || raw === null || raw === undefined ? null : Number(raw)))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= 1 && value <= max),
      `${label} must be a whole number between 1 and ${max}`,
    );

/** A list sent as JSON text inside a multipart form. */
export const jsonList = <S extends z.ZodType>(items: S, message: string) =>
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

export const password = (label: string) =>
  text(label, {
    min: 8,
    max: 72,
    pattern: [/^(?=.*\d)(?=.*[a-zA-Z]).+$/, `${label} needs at least one letter and one number`],
  });
