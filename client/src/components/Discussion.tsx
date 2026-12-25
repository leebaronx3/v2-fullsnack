import type { Comment, Project, Thread } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { plural, timeAgo } from '../lib/format';
import { queries, queryClient } from '../lib/queries';
import { useAction, useUser } from '../lib/session';
import { Avatar, ConfirmButton, Field, Pending, RichText, TextArea } from './ui';

const Byline = ({ item }: { item: Pick<Comment, 'author' | 'createdAt'> }) => (
  <p className="byline">
    <Avatar person={item.author} size={28} />
    <Link to={`/people/${item.author.username}`}>{item.author.username}</Link>
    <span className="muted">{timeAgo(item.createdAt)}</span>
  </p>
);

function ReplyForm({ onSend }: { onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="reply-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await onSend(text)) setText('');
        setBusy(false);
      }}
    >
      <TextArea
        label="Reply"
        hint="Put code between ``` marks."
        rows={2}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="button button-small" disabled={busy || !text.trim()}>
        Send reply
      </button>
    </form>
  );
}

interface ThreadItemProps {
  thread: Thread;
  ownerId: number;
  onChange: (comments: Comment[]) => void;
  onRemove: () => void;
}
function ThreadItem({ thread, ownerId, onChange, onRemove }: ThreadItemProps) {
  const user = useUser();
  const run = useAction();
  const canDelete = (authorId: number) => user && [authorId, ownerId].includes(user.id);

  return (
    <li className="thread">
      <Byline item={thread} />
      <h3 dir="auto">{thread.topic}</h3>
      {thread.body && <RichText text={thread.body} />}
      <details>
        <summary>
          {thread.comments.length ? plural(thread.comments.length, 'reply', 'replies') : 'Reply'}
        </summary>
        <ul className="comments">
          {thread.comments.map((c) => (
            <li key={c.id}>
              <Byline item={c} />
              <RichText text={c.text} />
              {canDelete(c.author.id) && (
                <ConfirmButton
                  title="Delete this reply?"
                  detail="It will be gone for everyone."
                  confirmLabel="Delete reply"
                  onConfirm={() =>
                    run(async () => {
                      await api(`/comments/${c.id}`, { method: 'DELETE' });
                      onChange(thread.comments.filter((x) => x.id !== c.id));
                    })
                  }
                >
                  Delete
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
        {user ? (
          <ReplyForm
            onSend={(text) =>
              run(async () => {
                const path = `/threads/${thread.id}/comments`;
                onChange([...thread.comments, await api<Comment>(path, { method: 'POST', body: { text } })]);
              })
            }
          />
        ) : (
          <p>
            <Link to="/login">Sign in</Link> to reply.
          </p>
        )}
        {canDelete(thread.author.id) && (
          <ConfirmButton
            title="Delete this discussion?"
            detail="All its replies will be deleted too."
            confirmLabel="Delete discussion"
            onConfirm={() =>
              run(async () => {
                await api(`/threads/${thread.id}`, { method: 'DELETE' });
                onRemove();
              })
            }
          >
            Delete discussion
          </ConfirmButton>
        )}
      </details>
    </li>
  );
}

export default function Discussion({ project }: { project: Project }) {
  const user = useUser();
  const run = useAction();
  const query = queries.threads(project.id);
  const { data: threads, error, refetch } = useQuery(query);
  const [form, setForm] = useState({ topic: '', body: '' });
  const [busy, setBusy] = useState(false);
  const update = (change: (threads: Thread[]) => Thread[]) =>
    queryClient.setQueryData(query.queryKey, (current) => current && change(current));

  return (
    <section className="section" aria-labelledby="discussion-title">
      <h2 id="discussion-title">Discussion</h2>
      {error && <Pending error={error} onRetry={refetch} />}
      {user ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            await run(async () => {
              const path = `/projects/${project.id}/threads`;
              const thread = await api<Thread>(path, { method: 'POST', body: form });
              update((list) => [thread, ...list]);
              setForm({ topic: '', body: '' });
            });
            setBusy(false);
          }}
        >
          <Field
            label="Ask something"
            maxLength={75}
            dir="auto"
            placeholder="What are you stuck on?"
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
          />
          {form.topic && (
            <TextArea
              label="Details"
              hint="Put code between ``` marks."
              rows={4}
              maxLength={1000}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
          )}
          <button
            type="submit"
            className="button button-small"
            disabled={busy || form.topic.trim().length < 2}
          >
            Post question
          </button>
        </form>
      ) : (
        <p>
          <Link to={`/login?next=/projects/${project.id}`}>Sign in</Link> to ask a question.
        </p>
      )}
      {threads?.length === 0 && <p className="muted">No questions yet.</p>}
      <ul className="threads">
        {threads?.map((t) => (
          <ThreadItem
            key={t.id}
            thread={t}
            ownerId={project.author.id}
            onChange={(comments) =>
              update((list) => list.map((x) => (x.id === t.id ? { ...x, comments } : x)))
            }
            onRemove={() => update((list) => list.filter((x) => x.id !== t.id))}
          />
        ))}
      </ul>
    </section>
  );
}
