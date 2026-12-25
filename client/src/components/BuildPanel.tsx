import type { MyBuild, Project } from '@shared/api';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useForm } from '../lib/form';
import { useAction, useUser } from '../lib/session';
import { toast } from '../lib/toast';
import { BuildLinks, ConfirmButton, Field, Progress, TextArea } from './ui';

interface FinishProps {
  project: Project;
  build: MyBuild;
  onSaved: (build: MyBuild) => void;
  onCancel: () => void;
}
function FinishForm({ project, build, onSaved, onCancel }: FinishProps) {
  const done = build.status === 'done';
  const { field, submit, busy } = useForm(
    { repoUrl: build.repoUrl ?? '', demoUrl: build.demoUrl ?? '', note: build.note ?? '' },
    async (values) => {
      const body = { ...values, status: 'done' };
      onSaved(await api<MyBuild>(`/projects/${project.id}/build`, { method: 'PUT', body }));
      toast(done ? 'Build updated' : 'Your build is on the project page');
    },
  );
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>Show how it turned out</h2>
      <Field label="Link to the code" type="url" placeholder="https://github.com/…" {...field('repoUrl')} />
      <Field label="Link to the live version" type="url" placeholder="https://…" {...field('demoUrl')} />
      <TextArea label="What did you learn or do differently?" rows={3} maxLength={300} {...field('note')} />
      <div className="actions">
        <button type="submit" className="button" disabled={busy}>
          {done ? 'Save changes' : 'Show my build'}
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

interface Props {
  project: Project;
  onChange: (build: MyBuild | null) => void;
}
/** The visitor's own build: follow the steps, keep a journal, share the result. */
export default function BuildPanel({ project, onChange }: Props) {
  const [finishing, setFinishing] = useState(false);
  const run = useAction();
  const user = useUser();
  const build = project.myBuild;
  if (!build || !user) return null;

  if (finishing) {
    return (
      <FinishForm
        project={project}
        build={build}
        onCancel={() => setFinishing(false)}
        onSaved={(saved) => {
          onChange(saved);
          setFinishing(false);
        }}
      />
    );
  }
  const done = build.status === 'done';
  return (
    <div className="panel">
      <h2>{done ? 'You finished this one' : 'You are building this'}</h2>
      {done && <BuildLinks build={build} />}
      {!done && project.steps.length > 0 && (
        <Progress done={build.doneSteps.length} total={project.steps.length} />
      )}
      <div className="actions">
        <button type="button" className="button" onClick={() => setFinishing(true)}>
          {done ? 'Edit links' : 'I finished it'}
        </button>
        <Link className="button button-ghost" to={`/projects/${project.id}/builds/${user.username}`}>
          Open my journal
        </Link>
        <ConfirmButton
          title={done ? 'Remove your build?' : 'Stop building this?'}
          detail="Your ticked steps, journal, links and cheers will be deleted."
          confirmLabel={done ? 'Remove build' : 'Stop building'}
          onConfirm={() =>
            run(async () => {
              await api(`/projects/${project.id}/build`, { method: 'DELETE' });
              onChange(null);
            })
          }
        >
          {done ? 'Remove' : 'Stop building'}
        </ConfirmButton>
      </div>
    </div>
  );
}
