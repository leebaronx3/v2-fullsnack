import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAction, useAuth } from '../lib/auth'
import { plural, timeAgo } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Avatar, ConfirmButton, Field, Problem, RichText } from './ui'

const Byline = ({ item }) => (
  <p className="byline">
    <Avatar person={item.author} size={28} />
    <Link to={`/people/${item.author.username}`}>{item.author.username}</Link>
    <span className="muted">{timeAgo(item.createdAt)}</span>
  </p>
)

function ReplyForm({ onSend }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    if (await onSend(text)) setText('')
    setBusy(false)
  }
  return (
    <form className="reply-form" onSubmit={submit}>
      <Field as="textarea" label="Reply" hint="Put code between ``` marks." rows={2} maxLength={2000} dir="auto"
        value={text} onChange={e => setText(e.target.value)} />
      <button className="button button-small" disabled={busy || !text.trim()}>Send reply</button>
    </form>
  )
}

function Thread({ thread, ownerId, onChange, onRemove }) {
  const { user } = useAuth()
  const run = useAction()
  const canDelete = item => user && [item.author.id, ownerId].includes(user.id)

  const reply = text => run(async () => {
    const comment = await api(`/threads/${thread.id}/comments`, { method: 'POST', body: { text } })
    onChange({ ...thread, comments: [...thread.comments, comment] })
    return true
  })
  const removeComment = id => run(async () => {
    await api(`/comments/${id}`, { method: 'DELETE' })
    onChange({ ...thread, comments: thread.comments.filter(c => c.id !== id) })
  })
  const removeThread = () => run(async () => {
    await api(`/threads/${thread.id}`, { method: 'DELETE' })
    onRemove()
  })

  return (
    <li className="thread">
      <Byline item={thread} />
      <h3 dir="auto">{thread.topic}</h3>
      {thread.body && <RichText text={thread.body} />}
      <details>
        <summary>{thread.comments.length ? plural(thread.comments.length, 'reply', 'replies') : 'Reply'}</summary>
        <ul className="comments">
          {thread.comments.map(c => (
            <li key={c.id}>
              <Byline item={c} />
              <RichText text={c.text} />
              {canDelete(c) && <ConfirmButton className="text-button" title="Delete this reply?" detail="It will be gone for everyone."
                confirmLabel="Delete reply" onConfirm={() => removeComment(c.id)}>Delete</ConfirmButton>}
            </li>
          ))}
        </ul>
        {user ? <ReplyForm onSend={reply} /> : <p><Link to="/login">Sign in</Link> to reply.</p>}
        {canDelete(thread) && <ConfirmButton className="text-button" title="Delete this discussion?" detail="All its replies will be deleted too."
          confirmLabel="Delete discussion" onConfirm={removeThread}>Delete discussion</ConfirmButton>}
      </details>
    </li>
  )
}

export default function Discussion({ project }) {
  const { user } = useAuth()
  const run = useAction()
  const { data: threads, error, reload, setData } = useApi(`/projects/${project.id}/threads`)
  const [form, setForm] = useState({ topic: '', body: '' })
  const [busy, setBusy] = useState(false)
  const set = e => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    await run(async () => {
      const thread = await api(`/projects/${project.id}/threads`, { method: 'POST', body: form })
      setData(list => [thread, ...list])
      setForm({ topic: '', body: '' })
    })
    setBusy(false)
  }

  return (
    <section className="section" aria-labelledby="discussion-title">
      <h2 id="discussion-title">Discussion</h2>
      {error && <Problem error={error} onRetry={reload} />}
      {threads && (user
        ? <form className="panel" onSubmit={submit}>
          <Field label="Ask something" name="topic" value={form.topic} onChange={set} maxLength={75} dir="auto" placeholder="What are you stuck on?" />
          {form.topic && <Field as="textarea" label="Details" hint="Put code between ``` marks." name="body" rows={4} maxLength={1000} dir="auto" value={form.body} onChange={set} />}
          <button className="button button-small" disabled={busy || form.topic.trim().length < 2}>Post question</button>
        </form>
        : <p><Link to={`/login?next=/projects/${project.id}`}>Sign in</Link> to ask a question.</p>)}
      {threads?.length === 0 && <p className="muted">No questions yet.</p>}
      <ul className="threads">
        {threads?.map(t => <Thread key={t.id} thread={t} ownerId={project.author.id}
          onChange={next => setData(list => list.map(x => x.id === t.id ? next : x))}
          onRemove={() => setData(list => list.filter(x => x.id !== t.id))} />)}
      </ul>
    </section>
  )
}
