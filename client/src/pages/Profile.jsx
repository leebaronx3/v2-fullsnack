import { Link, useParams } from 'react-router-dom'
import { Shelf } from '../components/Pack'
import { Avatar, BuildLinks, Loading, Problem, RichText } from '../components/ui'
import { useAuth } from '../lib/auth'
import { timeAgo } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function Profile() {
  const { username } = useParams()
  const { user } = useAuth()
  const { data: person, error, reload } = useApi(`/users/${encodeURIComponent(username)}`)
  if (error) return <div className="page"><Problem error={error} onRetry={reload} /></div>
  if (!person) return <div className="page"><Loading /></div>

  return (
    <div className="page">
      <title>{`${person.username} | Full Snack`}</title>
      <div className="profile-head">
        <Avatar person={person} size={104} />
        <div>
          <h1>{person.username}</h1>
          {person.occupation && <p>{person.occupation}</p>}
          {person.bio && <RichText text={person.bio} />}
          <p className="build-links">
            {person.githubUrl && <a href={person.githubUrl} target="_blank" rel="noopener noreferrer nofollow">GitHub</a>}
            {user?.id === person.id && <Link to="/settings">Edit your profile</Link>}
          </p>
        </div>
      </div>
      <section className="section">
        <h2>Finished builds</h2>
        {person.builds.length === 0 && <p className="muted">None yet.</p>}
        {person.builds.length > 0 && <ul className="build-list">
          {person.builds.map(b => (
            <li key={b.id}><div>
              <p><Link to={`/projects/${b.project.id}`} dir="auto">{b.project.name}</Link> <span className="muted">finished {timeAgo(b.finishedAt)}</span></p>
              {b.note && <p dir="auto">{b.note}</p>}
              <BuildLinks build={b} />
            </div></li>
          ))}
        </ul>}
      </section>
      <section className="section">
        <h2>Published projects</h2>
        {person.projects.length ? <Shelf projects={person.projects} /> : <p className="muted">None yet.</p>}
      </section>
    </div>
  )
}
