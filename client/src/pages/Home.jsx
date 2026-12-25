import { Link } from 'react-router-dom'
import Machine from '../components/Machine'
import { Avatar, BuildLinks, Problem } from '../components/ui'
import { useAuth } from '../lib/auth'
import { timeAgo } from '../lib/format'
import { useApi } from '../lib/useApi'

export default function Home() {
  const { user } = useAuth()
  const projects = useApi('/projects?sort=likes')
  const builds = useApi('/projects/builds/recent')

  return (
    <>
      <title>Full Snack: full stack projects to build</title>
      <div className="hero">
        <div className="hero-text">
          <h1>Hungry for your next project?</h1>
          <p>Every bag is a full stack project someone has already planned: what to build, in which steps, with which tools. Pick one and make your own version.</p>
          <div className="actions">
            <Link className="button button-large" to="/explore">Browse all projects</Link>
            {!user && <Link className="button button-large button-outline" to="/signup">Create account</Link>}
          </div>
        </div>
        {projects.error
          ? <Problem error={projects.error} onRetry={projects.reload} />
          : projects.data?.items.length === 0
            ? <div className="empty"><p>The machine is empty. The first project could be yours.</p><Link className="button" to="/projects/new">Publish a project</Link></div>
            : <Machine projects={projects.data?.items || []} />}
      </div>

      <div className="page">
        <section className="section">
          <h2>How it works</h2>
          <ol className="how">
            <li><h3>Pick a project</h3><p>Filter by technology and level, or start with the quickest ones.</p></li>
            <li><h3>Build it step by step</h3><p>Tick off steps as you go, download the assets and ask when you get stuck.</p></li>
            <li><h3>Show your version</h3><p>Add a link to your code. It appears on the project and on your profile.</p></li>
          </ol>
        </section>

        {builds.data?.length > 0 && <section className="section">
          <h2>Just finished</h2>
          <ul className="build-list">
            {builds.data.map(b => (
              <li key={b.id}>
                <Avatar person={b.user} size={44} />
                <div>
                  <p><Link to={`/people/${b.user.username}`}>{b.user.username}</Link> built <Link to={`/projects/${b.project.id}`} dir="auto">{b.project.name}</Link> <span className="muted">{timeAgo(b.finishedAt)}</span></p>
                  {b.note && <p dir="auto">{b.note}</p>}
                  <BuildLinks build={b} />
                </div>
              </li>
            ))}
          </ul>
        </section>}

        <section className="section publish-call">
          <h2>Have an idea you won’t get to?</h2>
          <p>Write it down as a project and let someone else build it.</p>
          <Link className="button" to="/projects/new">Publish a project</Link>
        </section>
      </div>
    </>
  )
}
