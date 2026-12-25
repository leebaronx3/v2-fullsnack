import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import BuildList from '../components/BuildList';
import ComboCard from '../components/ComboCard';
import Machine from '../components/Machine';
import { Pending } from '../components/ui';
import { queries } from '../lib/queries';

export function Component() {
  const projects = useQuery(queries.projects('sort=likes'));
  const builds = useQuery(queries.recentBuilds());
  const combos = useQuery(queries.combos());

  return (
    <>
      <title>Full Snack: full stack projects to build</title>
      <div className="hero">
        <div className="hero-text">
          <h1>Hungry for your next project?</h1>
          <p>
            Every bag is a full stack project someone has already planned: what to build, in which steps, with
            which tools. Pick one and make your own version.
          </p>
          <Link className="button button-large" to="/explore">
            Browse all projects
          </Link>
        </div>
        {projects.error ? (
          <Pending error={projects.error} onRetry={projects.refetch} />
        ) : projects.data?.items.length === 0 ? (
          <div className="empty">
            <p>The machine is empty. The first project could be yours.</p>
            <Link className="button" to="/projects/new">
              Publish a project
            </Link>
          </div>
        ) : (
          <Machine projects={projects.data?.items ?? []} />
        )}
      </div>

      {combos.data && combos.data.length > 0 && (
        <section className="page">
          <div className="section-head">
            <h2>Combos: projects that build on each other</h2>
            <Link to="/combos">All combos</Link>
          </div>
          <ul className="combo-grid">
            {combos.data.slice(0, 3).map((c) => (
              <ComboCard key={c.id} combo={c} />
            ))}
          </ul>
        </section>
      )}

      <section className="band">
        <div className="page">
          <h2>Nothing sounds right? Mix your own.</h2>
          <p>Three reels, a few thousand ideas nobody asked for yet.</p>
          <Link className="button button-large" to="/mix">
            Mix an idea
          </Link>
        </div>
      </section>

      {builds.data && builds.data.length > 0 && (
        <section className="page">
          <div className="section-head">
            <h2>Just finished</h2>
          </div>
          <BuildList builds={builds.data} />
        </section>
      )}
    </>
  );
}
