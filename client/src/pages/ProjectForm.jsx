import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import Pack from '../components/Pack'
import { Field, Loading, Problem } from '../components/ui'
import { api, fileUrl } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { useApi } from '../lib/useApi'

let nextKey = 0
const step = (title = '', id = null) => ({ key: ++nextKey, id, title })

const blank = {
  name: '', description: '', githubUrl: '', levelId: null, estimatedHours: '', techIds: [], steps: [step(), step(), step()],
  oldPictures: [], removePictures: [], newPictures: [], assets: null, oldAssets: null, removeAssets: false
}
const fromProject = p => ({
  ...blank, name: p.name, description: p.description || '', githubUrl: p.githubUrl || '', levelId: p.level.id,
  estimatedHours: p.estimatedHours || '', techIds: p.techs.map(t => t.id),
  steps: p.steps.length ? p.steps.map(s => step(s.title, s.id)) : [step()], oldPictures: p.pictures, oldAssets: p.assetsName
})

function Steps({ steps, onChange, error }) {
  const move = (i, by) => {
    const next = [...steps];
    [next[i], next[i + by]] = [next[i + by], next[i]]
    onChange(next)
  }
  return (
    <fieldset className="field">
      <legend>Steps</legend>
      <p className="hint">Break the work into pieces that each give something to look at. Builders tick them off as they go.</p>
      <ol className="step-editor">
        {steps.map((s, i) => (
          <li key={s.key}>
            <input aria-label={`Step ${i + 1}`} value={s.title} maxLength={120} dir="auto"
              onChange={e => onChange(steps.map(x => x.key === s.key ? { ...x, title: e.target.value } : x))}
              onKeyDown={e => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                if (steps.length < 20) onChange(steps.toSpliced(i + 1, 0, step()))
              }}
              autoFocus={s.focus} />
            <button type="button" className="icon-button" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={18} /></button>
            <button type="button" className="icon-button" aria-label={`Move step ${i + 1} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}><ArrowDown size={18} /></button>
            <button type="button" className="icon-button" aria-label={`Delete step ${i + 1}`} onClick={() => onChange(steps.filter(x => x.key !== s.key))}><X size={18} /></button>
          </li>
        ))}
      </ol>
      {steps.length < 20 && <button type="button" className="button button-small button-outline" onClick={() => onChange([...steps, { ...step(), focus: true }])}>Add a step</button>}
      {error && <p className="error">{error}</p>}
    </fieldset>
  )
}

function Editor({ initial, id, lookups }) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const set = changes => {
    setForm(f => ({ ...f, ...changes }))
    // A problem goes away once its field is touched. The next save checks again.
    const touched = Object.keys(changes).map(k => (k.endsWith('Pictures') ? 'pictures' : k))
    setErrors(all => Object.fromEntries(Object.entries(all).filter(([k]) => !touched.includes(k))))
  }
  const text = name => ({ name, value: form[name], error: errors[name], onChange: e => set({ [name]: e.target.value }) })

  const previews = useMemo(() => form.newPictures.map(f => URL.createObjectURL(f)), [form.newPictures])
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews])

  const keptPictures = form.oldPictures.filter(p => !form.removePictures.includes(p.id))
  const pictureCount = keptPictures.length + form.newPictures.length
  const cover = keptPictures[0] ? fileUrl(keptPictures[0].src) : previews[0]

  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    const body = new FormData()
    for (const name of ['name', 'description', 'githubUrl', 'estimatedHours']) body.append(name, form[name])
    body.append('levelId', form.levelId ?? '')
    body.append('techIds', JSON.stringify(form.techIds))
    body.append('steps', JSON.stringify(form.steps.map(({ id: stepId, title }) => ({ id: stepId, title }))))
    body.append('removePictures', JSON.stringify(form.removePictures))
    body.append('removeAssets', String(form.removeAssets))
    form.newPictures.forEach(f => body.append('pictures', f))
    if (form.assets) body.append('assets', form.assets)
    try {
      const saved = await api(id ? `/projects/${id}` : '/projects', { method: id ? 'PUT' : 'POST', body })
      toast(id ? 'Changes saved' : 'Project published')
      navigate(`/projects/${saved.id}`)
    } catch (err) {
      setErrors(err.fields || {})
      toast(err.message, 'error')
      setBusy(false)
      requestAnimationFrame(() => document.querySelector('.project-form .error')?.scrollIntoView({ block: 'center' }))
    }
  }

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <div>
        <Field label="Name" maxLength={30} dir="auto" {...text('name')} />
        <Field as="textarea" label="Description" hint="What does it do, and what makes it interesting to build?" rows={7} maxLength={2000} dir="auto" {...text('description')} />
        <fieldset className="field">
          <legend>Level</legend>
          {lookups.levels.map(l => (
            <label key={l.id} className="chip"><input type="radio" name="level" checked={form.levelId === l.id} onChange={() => set({ levelId: l.id })} /><span>{l.name}</span></label>
          ))}
          {errors.levelId && <p className="error">{errors.levelId}</p>}
        </fieldset>
        <Field label="Hours to build" hint="A rough guess is fine." type="number" min="1" max="1000" inputMode="numeric" {...text('estimatedHours')} />
        <fieldset className="field">
          <legend>Technologies</legend>
          {lookups.techs.map(t => (
            <label key={t.id} className="chip"><input type="checkbox" checked={form.techIds.includes(t.id)}
              onChange={e => set({ techIds: e.target.checked ? [...form.techIds, t.id] : form.techIds.filter(x => x !== t.id) })} /><span>{t.name}</span></label>
          ))}
          {errors.techIds && <p className="error">{errors.techIds}</p>}
        </fieldset>
        <Steps steps={form.steps} error={errors.steps} onChange={steps => set({ steps })} />

        <fieldset className="field">
          <legend>Pictures</legend>
          <p className="hint">Up to 10. The first one shows through the window of the bag.</p>
          {pictureCount > 0 && <ul className="picture-editor">
            {keptPictures.map(p => <li key={p.id}><img src={fileUrl(p.src)} alt="" />
              <button type="button" className="icon-button" aria-label="Remove picture" onClick={() => set({ removePictures: [...form.removePictures, p.id] })}><X size={18} /></button></li>)}
            {previews.map((src, i) => <li key={src}><img src={src} alt="" />
              <button type="button" className="icon-button" aria-label="Remove picture" onClick={() => set({ newPictures: form.newPictures.filter((_, n) => n !== i) })}><X size={18} /></button></li>)}
          </ul>}
          {pictureCount < 10 && <label className="button button-small button-outline file-button">Add pictures
            <input type="file" multiple accept=".png,.jpg,.jpeg,.webp,.gif" onChange={e => {
              set({ newPictures: [...form.newPictures, ...e.target.files].slice(0, 10 - keptPictures.length) })
              e.target.value = ''
            }} /></label>}
          {errors.pictures && <p className="error">{errors.pictures}</p>}
        </fieldset>

        <fieldset className="field">
          <legend>Assets file</legend>
          <p className="hint">Images, designs or data that builders need, in one ZIP, RAR or 7z up to 20 MB.</p>
          {(form.assets || (form.oldAssets && !form.removeAssets)) && <p className="asset-row"><span>{form.assets?.name || form.oldAssets}</span>
            <button type="button" className="text-button" onClick={() => set({ assets: null, removeAssets: Boolean(form.oldAssets) })}>Remove</button></p>}
          <label className="button button-small button-outline file-button">Choose file
            <input type="file" accept=".zip,.rar,.7z" onChange={e => { if (e.target.files[0]) set({ assets: e.target.files[0] }); e.target.value = '' }} /></label>
        </fieldset>
        <Field label="Link to your own version" hint="Optional. Lets people compare after they finish." type="url" placeholder="https://github.com/…" {...text('githubUrl')} />
        <button className="button button-large" disabled={busy}>{id ? 'Save changes' : 'Publish project'}</button>
      </div>
      <div className="form-preview" aria-hidden="true">
        <Pack size="large" cover={cover} project={{ id: Number(id) || 0, name: form.name, level: lookups.levels.find(l => l.id === form.levelId) }} />
      </div>
    </form>
  )
}

export default function ProjectForm() {
  const { id } = useParams()
  const { user } = useAuth()
  const lookups = useApi('/lookups')
  const project = useApi(id && `/projects/${id}`)
  const error = lookups.error || project.error
  const ready = lookups.data && (!id || project.data)

  let content = <Loading />
  if (error) content = <Problem error={error} onRetry={() => { lookups.reload(); project.reload() }} />
  else if (ready && id && project.data.author.id !== user.id) content = <Problem error={{ status: 404, message: 'Only the person who published this project can change it.' }} />
  else if (ready) content = <Editor id={id} lookups={lookups.data} initial={id ? fromProject(project.data) : blank} />

  return (
    <div className="page">
      <title>{id ? 'Edit project | Full Snack' : 'Publish a project | Full Snack'}</title>
      <h1>{id ? 'Edit project' : 'Publish a project'}</h1>
      {content}
    </div>
  )
}
