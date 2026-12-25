import type { BuildPage, JournalUpdate } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { PartyPopper } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import Pack, { flavourStyle } from '../components/Pack';
import { Avatar, BuildLinks, ConfirmButton, Pending, Progress, RichText, TextArea } from '../components/ui';
import { api } from '../lib/api';
import { timeAgo } from '../lib/format';
import { queries, queryClient } from '../lib/queries';
import { useAction } from '../lib/session';

function Composer({ build, onPosted }: { build: BuildPage; onPosted: (update: JournalUpdate) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const run = useAction();
  const isPrivate = build.status !== 'done' && build.updates.length === 0;
  return (
    <form
      className="panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const posted = await run(async () => {
          const path = `/projects/${build.project.id}/build/updates`;
          onPosted(await api<JournalUpdate>(path, { method: 'POST', body: { text } }));
        });
        if (posted) setText('');
        setBusy(false);
      }}
    >
      <TextArea
        label="What did you do today?"
        hint={
          isPrivate
            ? 'Only you can see this page. Your first update makes it public.'
            : 'Put code between ``` marks.'
        }
        rows={3}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="button" disabled={busy || !text.trim()}>
        {isPrivate ? 'Post and make public' : 'Post update'}
      </button>
    </form>
  );
}

export function Component() {
  const { id = '', username = '' } = useParams();
  const run = useAction();
  const query = queries.build(id, username);
  const { data: build, error, refetch } = useQuery(query);
  if (!build) return <Pending error={error} onRetry={refetch} />;

  const update = (change: Partial<BuildPage>) => {
    queryClient.setQueryData(query.queryKey, { ...build, ...change });
    queryClient.invalidateQueries({ queryKey: ['project', id, 'builds'], exact: true });
  };
  const cheer = () =>
    run(async () => {
      await api(`/builds/${build.id}/cheer`, { method: build.cheered ? 'DELETE' : 'PUT' });
      update({ cheered: !build.cheered, cheers: build.cheers + (build.cheered ? -1 : 1) });
    });
  const { project, steps } = build;
  const cheers = `${build.cheers} ${build.cheers === 1 ? 'cheer' : 'cheers'}`;

  return (
    <>
      <title>{`${project.name} by ${build.user.username} | Full Snack`}</title>
      <div className="build-hero" style={flavourStyle(project.id)}>
        <Link to={`/projects/${project.id}`} viewTransition aria-label={`Back to ${project.name}`}>
          <Pack project={project} shared />
        </Link>
        <div>
          <h1>
            {build.user.username} {build.status === 'done' ? 'built' : 'is building'}{' '}
            <span dir="auto">{project.name}</span>
          </h1>
          <p className="byline">
            <Avatar person={build.user} size={32} />
            <Link to={`/people/${build.user.username}`}>{build.user.username}</Link>
            <span>
              {build.finishedAt
                ? `finished ${timeAgo(build.finishedAt)}`
                : `started ${timeAgo(build.startedAt)}`}
            </span>
          </p>
          <div className="actions">
            {build.mine ? (
              <strong>{cheers}</strong>
            ) : (
              <button type="button" className="button" aria-pressed={build.cheered} onClick={cheer}>
                <PartyPopper size={18} aria-hidden="true" />
                {build.cheered ? `You cheered, ${cheers}` : `Cheer, ${cheers}`}
              </button>
            )}
            <BuildLinks build={build} />
          </div>
        </div>
      </div>
      <div className="page build-page">
        <section aria-labelledby="journal-title">
          <h2 id="journal-title">Journal</h2>
          {build.note && <blockquote dir="auto">{build.note}</blockquote>}
          {build.mine && (
            <Composer build={build} onPosted={(posted) => update({ updates: [posted, ...build.updates] })} />
          )}
          {build.updates.length === 0 && !build.mine && (
            <p className="muted">No updates were written for this build.</p>
          )}
          <ol className="journal">
            {build.updates.map((u) => (
              <li key={u.id}>
                <p className="muted">{timeAgo(u.createdAt)}</p>
                <RichText text={u.text} />
                {build.mine && (
                  <ConfirmButton
                    title="Delete this update?"
                    detail="It will be gone from your journal."
                    confirmLabel="Delete update"
                    onConfirm={() =>
                      run(async () => {
                        await api(`/projects/${project.id}/build/updates/${u.id}`, { method: 'DELETE' });
                        update({ updates: build.updates.filter((x) => x.id !== u.id) });
                      })
                    }
                  >
                    Delete
                  </ConfirmButton>
                )}
              </li>
            ))}
          </ol>
        </section>
        {steps.length > 0 && (
          <section aria-labelledby="build-steps">
            <h2 id="build-steps">Steps</h2>
            <Progress done={steps.filter((s) => s.done).length} total={steps.length} />
            <ul className="done-steps">
              {steps.map((s) => (
                <li key={s.id} className={s.done ? 'done' : undefined}>
                  <span dir="auto">{s.title}</span>
                  <span className="visually-hidden">{s.done ? ', done' : ', not done yet'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
