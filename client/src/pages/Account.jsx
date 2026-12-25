import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Field } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { safeNext } from '../lib/format'

function AccountForm({ path, names, button, children }) {
  const { user, setUser } = useAuth()
  const [params] = useSearchParams()
  const [form, setForm] = useState(Object.fromEntries(names.map(n => [n, ''])))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />

  const field = name => ({ name, required: true, value: form[name], error: error?.fields?.[name], onChange: e => { setForm({ ...form, [name]: e.target.value }); setError(null) } })
  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      setUser(await api(path, { method: 'POST', body: form }))
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }
  return (
    <form className="panel" onSubmit={submit} noValidate>
      {children(field)}
      {error && !Object.keys(error.fields).length && <p className="error" role="alert">{error.message}</p>}
      <button className="button" disabled={busy}>{button}</button>
    </form>
  )
}

function Switch({ to, question, children }) {
  const [params] = useSearchParams()
  return <p>{question} <Link to={`${to}?${params}`}>{children}</Link></p>
}

export function Login() {
  return (
    <div className="page page-narrow">
      <title>Sign in | Full Snack</title>
      <h1>Sign in</h1>
      <AccountForm path="/auth/login" names={['username', 'password']} button="Sign in">
        {field => <>
          <Field label="Username" autoComplete="username" autoCapitalize="none" {...field('username')} />
          <Field label="Password" type="password" autoComplete="current-password" {...field('password')} />
        </>}
      </AccountForm>
      <Switch to="/signup" question="New here?">Create an account</Switch>
    </div>
  )
}

export function Signup() {
  return (
    <div className="page page-narrow">
      <title>Create account | Full Snack</title>
      <h1>Create account</h1>
      <AccountForm path="/auth/signup" names={['username', 'email', 'password']} button="Create account">
        {field => <>
          <Field label="Username" hint="4 to 12 letters and numbers. Everyone can see it." autoComplete="username" autoCapitalize="none" maxLength={12} {...field('username')} />
          <Field label="Email" type="email" autoComplete="email" {...field('email')} />
          <Field label="Password" hint="At least 8 characters, with a letter and a number." type="password" autoComplete="new-password" {...field('password')} />
        </>}
      </AccountForm>
      <Switch to="/login" question="Already have an account?">Sign in</Switch>
    </div>
  )
}
