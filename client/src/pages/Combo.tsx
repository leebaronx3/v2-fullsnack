import type { Combo } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { comboHours } from '../components/ComboCard';
import Pack, { flavourStyle, Level } from '../components/Pack';
import { ConfirmButton, Field, Pending, TextArea } from '../components/ui';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { plural } from '../lib/format';
import { queries, queryClient } from '../lib/queries';
import { useAction, useUser } from '../lib/session';
import { toast } from '../lib/toast';

function EditCombo({ combo, onClose }: { combo: Combo; onClose: () => void }) {
  const [projects, setProjects] = useState(combo.projects);
  const run = useAction();
  const navigate = useNavigate();
  const { field, submit, busy } = useForm(
    { name: combo.name, description: combo.description ?? '' },
    async (values) => {
      const body = { ...values, projectIds: projects.map((p) => p.id) };
      await api(`/combos/${combo.id}`, { method: 'PUT', body });
      await queryClient.invalidateQueries({ queryKey: ['combos'] });
      toast('Changes saved');
      onClose();
    },
  );
  const move = (from: number, by: number) => {
    const next = [...projects];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(from + by, 0, moved);
    setProjects(next);
  };
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <Field label="Name" maxLength={40} dir="auto" {...field('name')} />
      <TextArea label="Description" rows={2} maxLength={300} {...field('description')} />
      <ol className="step-editor">
        {projects.map((p, i) => (
          <li key={p.id}>
            <span dir="auto">{p.name}</span>
            <button
              type="button"
              className="icon-button"
              aria-label={`Move ${p.name} up`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Move ${p.name} down`}
              disabled={i === projects.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Take ${p.name} out`}
              onClick={() => setProjects(projects.filter((x) => x.id !== p.id))}
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="submit" className="button" disabled={busy}>
          Save changes
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>
          Cancel
        </button>
        <ConfirmButton
          title="Delete this combo?"
          detail="The projects in it stay where they are."
          confirmLabel="Delete combo"
          onConfirm={() =>
            run(async () => {
              await api(`/combos/${combo.id}`, { method: 'DELETE' });
              queryClient.invalidateQueries({ queryKey: ['combos'], exact: true });
              navigate('/combos');
            })
          }
        >
          Delete combo
        </ConfirmButton>
      </div>
    </form>
  );
}

export function Component() {
  const { id = '' } = useParams();
  const user = useUser();
  const [editing, setEditing] = useState(false);
  const { data: combo, error, refetch } = useQuery(queries.combo(id));
  if (!combo) return <Pending error={error} onRetry={refetch} />;

  const mine = user?.id === combo.author.id;
  const hours = comboHours(combo);
  const finished = combo.projects.filter((p) => p.finished).length;
  const next = combo.projects.find((p) => !p.finished);
  return (
    <div className="page">
      <title>{`${combo.name} | Full Snack`}</title>
      <h1 dir="auto">{combo.name}</h1>
      {combo.description && (
        <p className="lead" dir="auto">
          {combo.description}
        </p>
      )}
      <p className="muted">
        {plural(combo.projects.length, 'project')}
        {hours > 0 && `, about ${plural(hours, 'hour')}`}, by{' '}
        <Link to={`/people/${combo.author.username}`}>{combo.author.username}</Link>
      </p>
      {user && finished > 0 && (
        <div className="progress combo-progress">
          <progress max={combo.projects.length} value={finished} aria-label="Projects finished" />
          <p>
            You finished {finished} of {combo.projects.length}
          </p>
        </div>
      )}
      {mine && !editing && (
        <button type="button" className="button button-ghost" onClick={() => setEditing(true)}>
          Edit combo
        </button>
      )}
      {mine && editing && <EditCombo combo={combo} onClose={() => setEditing(false)} />}
      {combo.projects.length === 0 && (
        <p className="empty">
          Nothing in it yet. Open a project and press “Add to combo”.{' '}
          <Link to="/explore">Explore projects</Link>
        </p>
      )}
      {!editing && (
        <ol className="course">
          {combo.projects.map((p) => (
            <li key={p.id} style={flavourStyle(p.id)} className={p.finished ? 'finished' : undefined}>
              <Link to={`/projects/${p.id}`} viewTransition aria-label={p.name}>
                <Pack project={p} />
              </Link>
              <div>
                <h2>
                  <Link to={`/projects/${p.id}`} viewTransition dir="auto">
                    {p.name}
                  </Link>
                </h2>
                <p>
                  <Level name={p.level.name} />
                  {p.estimatedHours && `, ${plural(p.estimatedHours, 'hour')}`}
                </p>
                <p>{p.techs.map((t) => t.name).join(', ')}</p>
                {p.finished && (
                  <p className="finished-mark">
                    <Check size={18} aria-hidden="true" /> You finished it
                  </p>
                )}
                {user && p === next && (
                  <Link className="button button-small" to={`/projects/${p.id}`} viewTransition>
                    {finished ? 'Build this next' : 'Start here'}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
