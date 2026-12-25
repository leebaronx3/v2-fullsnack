import { useState } from 'react'
import { Bookmark, Download, Heart, Link2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import BuildPanel from '../components/BuildPanel'
import Discussion from '../components/Discussion'
import Pack, { Level } from '../components/Pack'
import { Avatar, BuildLinks, ConfirmButton, Loading, Problem, RichText } from '../components/ui'
import { api, assetsUrl, fileUrl } from '../lib/api'
import { useAction, useAuth } from '../lib/auth'
import { plural, timeAgo } from '../lib/format'
import { useToast } from '../lib/toast'
import { useApi } from '../lib/useApi'

function Facts({ project, builds }) {
  const rows = [
    ['Time to build', project.estimatedHours ? plural(project.estimatedHours, 'hour') : 'Up to you'],
    ['Level', <Level name={project.level.name} />],
    ['Steps', project.steps.length],
    ['Building it now', builds?.building ?? 0],
    ['Finished builds', builds?.finished.length ?? 0],
    ['Likes', project.likes]
  ]
  return (
    <aside className="facts" aria-label="Project facts">
      <h2>Project facts</h2>
      <p className="facts-serving">Makes 1 full stack project</p>
      <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <p className="facts-ingredients"><strong>Ingredients:</strong> {project.techs.map((t, i) => (
        <span key={t.id}>{i > 0 && ', '}<Link to={`/explore?techs=${t.id}`}>{t.name}</Link></span>
      ))}.</p>
      {project.assetsName && <a className="button button-outline" href={assetsUrl(project.id)}><Download size={18} aria-hidden="true" />Download assets</a>}
      {project.githubUrl && <a href={project.githubUrl} target="_blank" rel="noopener noreferrer nofollow">See the original code</a>}
    </aside>
  )
}

function Pictures({ project }) {
  const [current, setCurrent] = useState(0)
  if (!project.pictures.length) return <div className="project-pack"><Pack project={project} size="large" /></div>
  return (
    <div className="pictures">
      <a href={fileUrl(project.pictures[current].src)} target="_blank" rel="noreferrer">
        <img src={fileUrl(project.pictures[current].src)} alt={`${project.name}, picture ${current + 1}`} />
      </a>
      {project.pictures.length > 1 && <div className="thumbs">
        {project.pictures.map((p, i) => (
          <button key={p.id} type="button" aria-label={`Picture ${i + 1}`} aria-pressed={i === current} onClick={() => setCurrent(i)}>
            <img src={fileUrl(p.src)} alt="" loading="lazy" />
          </button>
        ))}
      </div>}
    </div>
  )
}

export default function Project() {
  const { id } = useParams()
  const { user } = useAuth()
  const run = useAction()
  const toast = useToast()
  const navigate = useNavigate()
  const { data: project, error, reload, setData } = useApi(`/projects/${id}`)
  const builds = useApi(`/projects/${id}/builds`)

  if (error) return <div className="page"><Problem error={error} onRetry={reload} /></div>
  if (!project) return <div className="page"><Loading /></div>

  const toggle = (name, state, change = {}) => run(async () => {
    await api(`/projects/${id}/${name}`, { method: project[state] ? 'DELETE' : 'PUT' })
    setData(p => ({ ...p, ...change, [state]: !p[state] }))
  })
  const setBuild = myBuild => {
    setData(p => ({ ...p, myBuild }))
    builds.reload()
  }
  const tick = step => run(async () => {
    const done = project.myBuild.doneSteps.includes(step)
    await api(`/projects/${id}/build/steps/${step}`, { method: done ? 'DELETE' : 'PUT' })
    setData(p => ({ ...p, myBuild: { ...p.myBuild, doneSteps: done ? p.myBuild.doneSteps.filter(s => s !== step) : [...p.myBuild.doneSteps, step] } }))
  })
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: project.name, url: window.location.href })
      else {
        await navigator.clipboard.writeText(window.location.href)
        toast('Link copied')
      }
    } catch (err) {
      if (err.name !== 'AbortError') toast('The link could not be copied. Copy it from the address bar.', 'error')
    }
  }
  const remove = () => run(async () => {
    await api(`/projects/${id}`, { method: 'DELETE' })
    toast('Project removed')
    navigate('/shelf')
  })
  const building = project.myBuild?.status === 'building'

  return (
    <div className="page">
      <title>{`${project.name} | Full Snack`}</title>
      <div className="project">
        <Pictures project={project} />
        <div className="project-main">
          <h1 dir="auto">{project.name}</h1>
          <p className="byline">
            <Avatar person={project.author} size={32} />
            <Link to={`/people/${project.author.username}`}>{project.author.username}</Link>
            <span className="muted">published {timeAgo(project.createdAt)}</span>
          </p>
          <div className="actions">
            <button type="button" className="button button-outline" aria-pressed={project.liked}
              onClick={() => toggle('like', 'liked', { likes: project.likes + (project.liked ? -1 : 1) })}>
              <Heart size={18} aria-hidden="true" />{project.liked ? 'Liked' : 'Like'}</button>
            <button type="button" className="button button-outline" aria-pressed={project.saved} onClick={() => toggle('save', 'saved')}>
              <Bookmark size={18} aria-hidden="true" />{project.saved ? 'Saved' : 'Save for later'}</button>
            <button type="button" className="button button-outline" onClick={share}><Link2 size={18} aria-hidden="true" />Share</button>
          </div>
          {project.description ? <RichText text={project.description} /> : <p className="muted">No description.</p>}
          {user?.id === project.author.id && <div className="actions owner-actions">
            <Link className="button button-plain" to={`/projects/${id}/edit`}>Edit project</Link>
            <ConfirmButton title="Remove this project?" detail="It will disappear from Full Snack, including from the shelves of people who are building it."
              confirmLabel="Remove project" onConfirm={remove}>Remove project</ConfirmButton>
          </div>}
          <BuildPanel project={project} onBuild={setBuild} />
          {project.steps.length > 0 && <section className="section" aria-labelledby="steps-title">
            <h2 id="steps-title">Steps</h2>
            <ol className="steps">
              {project.steps.map(s => (
                <li key={s.id}>
                  {building
                    ? <label dir="auto"><input type="checkbox" checked={project.myBuild.doneSteps.includes(s.id)} onChange={() => tick(s.id)} /><span>{s.title}</span></label>
                    : <span dir="auto">{s.title}</span>}
                </li>
              ))}
            </ol>
          </section>}
        </div>
        <Facts project={project} builds={builds.data} />
      </div>

      <section className="section" aria-labelledby="builds-title">
        <h2 id="builds-title">How others built it</h2>
        {builds.data?.finished.length === 0 && <p className="muted">No one has finished it yet. You could be the first.</p>}
        {builds.data?.finished.length > 0 && <ul className="build-list">
          {builds.data.finished.map(b => (
            <li key={b.id}>
              <Avatar person={b.user} size={44} />
              <div>
                <p><Link to={`/people/${b.user.username}`}>{b.user.username}</Link> <span className="muted">finished {timeAgo(b.finishedAt)}</span></p>
                {b.note && <p dir="auto">{b.note}</p>}
                <BuildLinks build={b} />
              </div>
            </li>
          ))}
        </ul>}
      </section>
      <Discussion project={project} />
    </div>
  )
}
