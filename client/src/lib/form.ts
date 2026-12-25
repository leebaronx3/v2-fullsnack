import { type FormEvent, useState } from 'react';
import { ApiError } from './api';
import { toast } from './toast';

type Values = Record<string, string>;

/** State for a simple text form: values, the problems the server found, and saving. */
export function useForm<V extends Values>(
  initial: V,
  save: (values: V, set: (values: V) => void) => Promise<unknown>,
) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);

  const field = <K extends keyof V & string>(name: K) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: { target: { value: string } }) => {
      setValues({ ...values, [name]: e.target.value });
      // A problem goes away once its field is touched. The next save checks again.
      setErrors({ ...errors, [name]: undefined });
    },
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await save(values, setValues);
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {};
      setErrors(fields);
      if (!Object.keys(fields).length)
        toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
    }
    setBusy(false);
  };

  return { values, field, submit, busy };
}
