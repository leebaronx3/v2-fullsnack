import { useId, useRef } from 'react'
import { fileUrl } from '../lib/api'
import { parseText } from '../lib/format'

export function Avatar({ person, size = 36 }) {
  const style = { width: size, height: size, fontSize: size * 0.42 }
  return person.avatar
    ? <img className="avatar" src={fileUrl(person.avatar)} alt="" style={style} />
    : <span className="avatar" style={style} aria-hidden="true">{person.username[0].toUpperCase()}</span>
}

export function Field({ label, hint, error, as: Tag = 'input', children, ...props }) {
  const id = useId()
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      <Tag id={id} aria-invalid={Boolean(error)} aria-describedby={notes || undefined} {...props}>{children}</Tag>
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}

export function RichText({ text }) {
  return (
    <div className="rich-text" dir="auto">
      {parseText(text).map((part, i) => {
        if (part.type === 'block') return <pre key={i} dir="ltr"><code>{part.value}</code></pre>
        if (part.type === 'code') return <code key={i} dir="ltr">{part.value}</code>
        if (part.type === 'link') return <a key={i} href={part.value} target="_blank" rel="noopener noreferrer nofollow">{part.value}</a>
        return <span key={i}>{part.value}</span>
      })}
    </div>
  )
}

export function ConfirmButton({ children, title, detail, confirmLabel, onConfirm, className = 'button button-plain' }) {
  const dialog = useRef()
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current.showModal()}>{children}</button>
      <dialog ref={dialog} className="dialog" onClick={e => e.target === dialog.current && dialog.current.close()}>
        <div className="dialog-body">
          <h2>{title}</h2>
          <p>{detail}</p>
          <div className="actions">
            <button type="button" className="button button-danger" onClick={() => { dialog.current.close(); onConfirm() }}>{confirmLabel}</button>
            <button type="button" className="button button-plain" onClick={() => dialog.current.close()}>Cancel</button>
          </div>
        </div>
      </dialog>
    </>
  )
}

export function Problem({ error, onRetry }) {
  return (
    <div className="empty" role="alert">
      <p>{error.message}</p>
      {onRetry && error.status !== 404 && <button className="button" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export const Loading = () => <p className="loading" role="status">Loading…</p>

export function BuildLinks({ build }) {
  return (
    <span className="build-links">
      {build.repoUrl && <a href={build.repoUrl} target="_blank" rel="noopener noreferrer nofollow">See the code</a>}
      {build.demoUrl && <a href={build.demoUrl} target="_blank" rel="noopener noreferrer nofollow">Open it live</a>}
    </span>
  )
}
