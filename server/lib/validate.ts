import type { z } from 'zod';
import { check, type Fields } from '../../shared/forms.ts';
import { HttpError } from './http.ts';

export const invalid = (fields: Fields) => new HttpError(400, 'Some fields need fixing', fields);

/** The checked form, or a 400 answer that lists every problem. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = check(schema, input);
  if ('fields' in result) throw invalid(result.fields);
  return result.data;
}
