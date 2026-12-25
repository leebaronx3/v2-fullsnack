import { useEffect, useMemo, useState } from 'react'
import { Avatar, Field, Loading, Problem } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { useApi } from '../lib/useApi'

function useForm(initial, save) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const field = name => ({ name, value: form[name], error: errors[name], onChange: e => { setForm({ ...form, [name]: e.target.value }); setErrors({ ...errors, [name]: undefined }) } })
  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      toast(await save(form, setForm))
    } catch (err) {
      setErrors(err.fields || {})
      toast(err.message, 'error')
    }
    setBusy(false)
  }
  return { field, submit, busy }
}

function ProfileForm({ lookups }) {
  const { user, setUser } = useAuth()
  const [image, setImage] = useState(null)
  const preview = useMemo(() => image && URL.createObjectURL(image), [image])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const { field, submit, busy } = useForm({
    bio: user.bio || '', githubUrl: user.githubUrl || '', occupationId: user.occupationId || '', genderId: user.genderId || '', birthdate: user.birthdate || ''
  }, async form => {
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => body.append(k, v))
    if (image) body.append('profileImg', image)
    setUser(await api('/me', { method: 'PUT', body }))
    setImage(null)
    return 'Profile saved'
  })
  const options = list => [<option key="" value="">Not set</option>, ...list.map(o => <option key={o.id} value={o.id}>{o.name}</option>)]

  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Profile</h2>
      <div className="avatar-row">
        {preview ? <img className="avatar" src={preview} alt="" style={{ width: 72, height: 72 }} /> : <Avatar person={user} size={72} />}
        <label className="button button-small button-outline file-button">Change picture
          <input type="file" accept=".png,.jpg,.jpeg,.webp,.gif" onChange={e => { if (e.target.files[0]) setImage(e.target.files[0]); e.target.value = '' }} /></label>
      </div>
      <Field as="textarea" label="About you" rows={3} maxLength={300} dir="auto" {...field('bio')} />
      <Field label="GitHub link" type="url" placeholder="https://github.com/…" {...field('githubUrl')} />
      <Field as="select" label="Occupation" {...field('occupationId')}>{options(lookups.occupations)}</Field>
      <h3>Only you can see these</h3>
      <Field as="select" label="Gender" {...field('genderId')}>{options(lookups.genders)}</Field>
      <Field label="Birthdate" type="date" {...field('birthdate')} />
      <button className="button" disabled={busy}>Save profile</button>
    </form>
  )
}

function PasswordForm() {
  const { user } = useAuth()
  const empty = { currentPassword: '', newPassword: '' }
  const { field, submit, busy } = useForm(empty, async (form, setForm) => {
    await api('/auth/password', { method: 'PUT', body: form })
    setForm(empty)
    return 'Password changed. Other devices were signed out.'
  })
  return (
    <form onSubmit={submit} noValidate className="panel">
      <h2>Password</h2>
      <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
      <Field label="Current password" type="password" autoComplete="current-password" {...field('currentPassword')} />
      <Field label="New password" hint="At least 8 characters, with a letter and a number." type="password" autoComplete="new-password" {...field('newPassword')} />
      <button className="button" disabled={busy}>Change password</button>
    </form>
  )
}

export default function Settings() {
  const { data, error, reload } = useApi('/lookups')
  return (
    <div className="page page-narrow">
      <title>Settings | Full Snack</title>
      <h1>Settings</h1>
      {error && <Problem error={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && <><ProfileForm lookups={data} /><PasswordForm /></>}
    </div>
  )
}
