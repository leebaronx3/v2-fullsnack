import type { Account } from '@shared/api';
import type { ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { safeNext } from '../lib/format';
import { setUser, useUser } from '../lib/session';

interface Props<K extends string> {
  title: string;
  path: string;
  names: readonly K[];
  other: { question: string; label: string; to: string };
  /** Shown above the form. */
  intro?: ReactNode;
  children: (field: ReturnType<typeof useForm<Record<K, string>>>['field']) => ReactNode;
}

/** The frame that signing in and creating an account share. */
export default function AccountForm<K extends string>({
  title,
  path,
  names,
  other,
  intro,
  children,
}: Props<K>) {
  const user = useUser();
  const [params] = useSearchParams();
  const initial = Object.fromEntries(names.map((n) => [n, ''])) as Record<K, string>;
  const { field, submit, busy } = useForm(initial, async (values) =>
    setUser(await api<Account>(path, { method: 'POST', body: values })),
  );
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return (
    <div className="page page-narrow">
      <title>{`${title} | Full Snack`}</title>
      <h1>{title}</h1>
      {intro}
      <form className="panel" onSubmit={submit} noValidate>
        {children(field)}
        <button type="submit" className="button" disabled={busy}>
          {title}
        </button>
      </form>
      <p>
        {other.question} <Link to={`${other.to}?${params}`}>{other.label}</Link>
      </p>
    </div>
  );
}
