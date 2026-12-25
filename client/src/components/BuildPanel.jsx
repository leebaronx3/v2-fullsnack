import { useState } from 'react'
import { api } from '../lib/api'
import { useAction } from '../lib/auth'
import { useToast } from '../lib/toast'
import { BuildLinks, ConfirmButton, Field } from './ui'

function FinishForm({ project, onSaved, onCancel }) {
  const build = project.myBuild
  const toast = useToast()
  const [form, setForm] = useState({ repoUrl: build.repoUrl || '', demoUrl: build.demoUrl || '', note: build.note || '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const field = name => ({ name, value: form[name], error: errors[name], onChange: e => { setForm({ ...form, [name]: e.target.value }); setErrors({ ...errors, [name]: undefined }) } })

  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      onSaved(await api(`/projects/${project.id}/build`, { method: 'PUT', body: { ...form, status: 'done' } }))
      toast(build.status === 'done' ? 'Build updated' : 'Your build is on the project page')
    } catch (err) {
      setErrors(err.fields || {})
      if (!Object.keys(err.fields || {}).length) toast(err.message, 'error')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Link to the code" type="url" placeholder="https://github.com/…" {...field('repoUrl')} />
      <Field label="Link to the live version" type="url" placeholder="https://…" {...field('demoUrl')} />
      <Field as="textarea" label="What did you learn or do differently?" rows={3} maxLength={300} dir="auto" {...field('note')} />
      <div className="actions">
        <button className="button" disabled={busy}>{build.status === 'done' ? 'Save changes' : 'Show my build'}</button>
        <button type="button" className="button button-plain" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

// The visitor's own build: start, follow the steps, share the result.
export default function BuildPanel({ project, onBuild }) {
  const [finishing, setFinishing] = useState(false)
  const run = useAction()
  const toast = useToast()
  const build = project.myBuild
  const path = `/projects/${project.id}/build`

  const start = () => run(async () => {
    onBuild(await api(path, { method: 'POST' }))
    toast('It is on your shelf now')
  })
  const stop = () => run(async () => {
    await api(path, { method: 'DELETE' })
    onBuild(null)
  })

  if (!build) return <button type="button" className="button button-large" onClick={start}>Start building</button>
  if (finishing) return (
    <div className="panel">
      <h2>Show how it turned out</h2>
      <FinishForm project={project} onCancel={() => setFinishing(false)} onSaved={b => { onBuild(b); setFinishing(false) }} />
    </div>
  )
  const total = project.steps.length
  return (
    <div className="panel">
      <h2>{build.status === 'done' ? 'You finished this one' : 'You are building this'}</h2>
      {build.status === 'done'
        ? <p><BuildLinks build={build} /></p>
        : total > 0 && <>
          <progress max={total} value={build.doneSteps.length} aria-label="Steps done" />
          <p>{build.doneSteps.length} of {total} steps done</p>
        </>}
      <div className="actions">
        <button type="button" className="button" onClick={() => setFinishing(true)}>{build.status === 'done' ? 'Edit links' : 'I finished it'}</button>
        <ConfirmButton title={build.status === 'done' ? 'Remove your build?' : 'Stop building this?'}
          detail="Your ticked steps, links and note will be deleted."
          confirmLabel={build.status === 'done' ? 'Remove build' : 'Stop building'} onConfirm={stop}>
          {build.status === 'done' ? 'Remove' : 'Stop building'}
        </ConfirmButton>
      </div>
    </div>
  )
}
