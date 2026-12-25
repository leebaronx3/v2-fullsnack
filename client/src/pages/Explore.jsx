import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Shelf } from '../components/Pack'
import { Field, Loading, Problem } from '../components/ui'
import { api } from '../lib/api'
import { plural } from '../lib/format'
import { useToast } from '../lib/toast'
import { useApi } from '../lib/useApi'

const SORTS = [['newest', 'Newest'], ['likes', 'Most liked'], ['builds', 'Most built'], ['quickest', 'Quickest to build']]
const list = value => (value ? value.split(',') : [])

export default function Explore() {
  // The address holds the filters, so a search can be shared or returned to with the back button.
  const [params, setParams] = useSearchParams()
  const { data, error, loading, reload } = useApi(`/projects?${params}`)
  const lookups = useApi('/lookups')
  const [search, setSearch] = useState(params.get('search') || '')
  const navigate = useNavigate()
  const toast = useToast()

  // Reads the address itself: `params` can be one render behind when two changes come close together.
  const live = () => new URLSearchParams(window.location.search)
  const update = (name, value, replace = false) => {
    const next = live()
    if ((next.get(name) || '') === value) return
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next, { replace })
  }

  const current = params.get('search') || ''
  useEffect(() => setSearch(current), [current])
  useEffect(() => {
    const timer = setTimeout(() => update('search', search.trim(), true), 350)
    return () => clearTimeout(timer)
  }, [search])

  const toggle = (name, id) => {
    const values = list(live().get(name))
    update(name, (values.includes(id) ? values.filter(v => v !== id) : [...values, id]).join(','))
  }
  const checks = (name, items) => items?.map(({ id, name: label }) => (
    <label key={id} className="chip">
      <input type="checkbox" checked={list(params.get(name)).includes(String(id))} onChange={() => toggle(name, String(id))} />
      <span>{label}</span>
    </label>
  ))

  const pick = async () => {
    try {
      navigate(`/projects/${(await api(`/projects/random?${params}`)).id}`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const active = ['search', 'techs', 'levels', 'assets'].some(k => params.get(k))
  const page = Number(params.get('page')) || 1
  const go = n => { update('page', n > 1 ? String(n) : ''); window.scrollTo(0, 0) }

  return (
    <div className="page explore">
      <title>Explore projects | Full Snack</title>
      <h1>Explore projects</h1>
      <div className="explore-top">
        <Field label="Search" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or description" />
        <Field as="select" label="Sort by" value={params.get('sort') || 'newest'} onChange={e => update('sort', e.target.value === 'newest' ? '' : e.target.value)}>
          {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Field>
        <button type="button" className="button button-outline" onClick={pick}>Pick one for me</button>
      </div>
      <div className="filters">
        <fieldset><legend>Level</legend>{checks('levels', lookups.data?.levels)}</fieldset>
        <fieldset><legend>Includes</legend>
          <label className="chip"><input type="checkbox" checked={params.get('assets') === '1'} onChange={e => update('assets', e.target.checked ? '1' : '')} /><span>Assets file</span></label>
        </fieldset>
        <fieldset><legend>Uses all of</legend>{checks('techs', lookups.data?.techs)}</fieldset>
      </div>

      {error && <Problem error={error} onRetry={reload} />}
      {!data && loading && <Loading />}
      {data && <div className={loading ? 'stale' : ''}>
        <p className="result-count" role="status">
          <span>{plural(data.total, 'project')}</span>
          {active && <button type="button" className="text-button" onClick={() => { setSearch(''); setParams({}) }}>Clear filters</button>}
        </p>
        {data.items.length > 0
          ? <Shelf projects={data.items} />
          : <div className="empty"><p>{active ? 'No project matches all of these. Try removing a technology.' : 'No projects yet.'}</p></div>}
        {data.pages > 1 && <nav className="pages" aria-label="Pages">
          <button className="button button-outline" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
          <span>Page {page} of {data.pages}</span>
          <button className="button button-outline" disabled={page >= data.pages} onClick={() => go(page + 1)}>Next</button>
        </nav>}
      </div>}
    </div>
  )
}
