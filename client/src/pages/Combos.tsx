import type { Created } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import ComboCard from '../components/ComboCard';
import { Field, Pending, TextArea } from '../components/ui';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { queries, queryClient } from '../lib/queries';
import { useUser } from '../lib/session';

function NewCombo() {
  const navigate = useNavigate();
  const { field, submit, busy } = useForm({ name: '', description: '' }, async (values) => {
    const { id } = await api<Created>('/combos', { method: 'POST', body: values });
    queryClient.invalidateQueries({ queryKey: ['combos'] });
    navigate(`/combos/${id}`);
  });
  return (
    <details className="panel new-combo">
      <summary>Make a combo</summary>
      <form onSubmit={submit} noValidate>
        <Field label="Name" maxLength={40} dir="auto" {...field('name')} />
        <TextArea
          label="Who is it for, and why this order?"
          rows={2}
          maxLength={300}
          {...field('description')}
        />
        <button type="submit" className="button" disabled={busy}>
          Create combo
        </button>
      </form>
    </details>
  );
}

export function Component() {
  const user = useUser();
  const { data: combos, error, refetch } = useQuery(queries.combos());
  if (!combos) return <Pending error={error} onRetry={refetch} />;
  return (
    <div className="page">
      <title>Combos | Full Snack</title>
      <h1>Combos</h1>
      <p className="lead">
        A few projects in an order that makes sense, where each one uses what you learned in the last.
      </p>
      {user && <NewCombo />}
      {combos.length === 0 && <p className="empty">No combos yet.</p>}
      <ul className="combo-grid">
        {combos.map((c) => (
          <ComboCard key={c.id} combo={c} />
        ))}
      </ul>
    </div>
  );
}
