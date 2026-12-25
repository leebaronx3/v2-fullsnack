import { Link } from 'react-router-dom'
import { Shelf } from '../components/Pack'
import { BuildLinks, Loading, Problem } from '../components/ui'
import { useApi } from '../lib/useApi'

function Group({ title, empty, action, projects, renderInfo }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {projects.length ? <Shelf projects={projects} renderInfo={renderInfo} /> : <p className="shelf-empty">{empty}</p>}
      {action}
    </section>
  )
}

export default function MyShelf() {
  const { data, error, reload } = useApi('/me/shelf')
  if (error) return <div className="page"><Problem error={error} onRetry={reload} /></div>
  if (!data) return <div className="page"><Loading /></div>
  const byProject = new Map(data.builds.map(b => [b.project.id, b]))
  const withStatus = status => data.builds.filter(b => b.status === status).map(b => b.project)

  return (
    <div className="page">
      <title>My shelf | Full Snack</title>
      <h1>My shelf</h1>
      <Group title="Building now" projects={withStatus('building')}
        empty={<>Nothing in progress. <Link to="/explore">Find something to build</Link>.</>}
        renderInfo={p => {
          const { stepsDone, stepsTotal } = byProject.get(p.id)
          return stepsTotal > 0 && <><progress max={stepsTotal} value={stepsDone} aria-label="Steps done" /><p>{stepsDone} of {stepsTotal} steps done</p></>
        }} />
      <Group title="Finished" projects={withStatus('done')} empty="Projects you finish will stand here."
        renderInfo={p => <BuildLinks build={byProject.get(p.id)} />} />
      <Group title="Saved for later" projects={data.saved} empty="Press “Save for later” on a project to keep it here." />
      <Group title="Published by you" projects={data.published} empty="You haven’t published a project yet."
        action={<Link className="button" to="/projects/new">Publish a project</Link>}
        renderInfo={p => <p><Link to={`/projects/${p.id}/edit`}>Edit</Link> <span className="muted">{p.likes} likes, {p.builds} builds</span></p>} />
    </div>
  )
}
