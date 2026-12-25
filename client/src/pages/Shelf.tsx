import type { BuildStatus, ProjectCard, ShelfBuild } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Shelf } from '../components/Pack';
import { BuildLinks, Pending, Progress } from '../components/ui';
import { plural } from '../lib/format';
import { queries } from '../lib/queries';
import { useUser } from '../lib/session';

interface GroupProps<P extends ProjectCard> {
  title: string;
  projects: P[];
  empty: ReactNode;
  renderInfo?: (project: P) => ReactNode;
}
function Group<P extends ProjectCard>({ title, projects, empty, renderInfo }: GroupProps<P>) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {projects.length ? (
        <Shelf projects={projects} renderInfo={renderInfo} />
      ) : (
        <p className="shelf-empty">{empty}</p>
      )}
    </section>
  );
}

export function Component() {
  const user = useUser();
  const { data, error, refetch } = useQuery(queries.shelf());
  if (!data || !user) return <Pending error={error} onRetry={refetch} />;

  const withStatus = (status: BuildStatus): (ProjectCard & { build: ShelfBuild })[] =>
    data.builds.filter((b) => b.status === status).map((build) => ({ ...build.project, build }));
  const journal = (p: ProjectCard) => <Link to={`/projects/${p.id}/builds/${user.username}`}>Journal</Link>;

  return (
    <div className="page">
      <title>My shelf | Full Snack</title>
      <h1>My shelf</h1>
      <Group
        title="Building now"
        projects={withStatus('building')}
        empty={
          <>
            Nothing in progress. <Link to="/explore">Find something to build</Link>.
          </>
        }
        renderInfo={(p) => (
          <>
            {p.build.stepsTotal > 0 && <Progress done={p.build.stepsDone} total={p.build.stepsTotal} />}
            {journal(p)}
          </>
        )}
      />
      <Group
        title="Finished"
        projects={withStatus('done')}
        empty="Projects you finish will stand here."
        renderInfo={(p) => (
          <span className="links">
            {journal(p)}
            <BuildLinks build={p.build} />
          </span>
        )}
      />
      <Group
        title="Saved for later"
        projects={data.saved}
        empty="Press “Save for later” on a project to keep it here."
      />
      <Group
        title="Published by you"
        projects={data.published}
        empty="You haven’t published a project yet."
        renderInfo={(p) => (
          <p>
            <Link to={`/projects/${p.id}/edit`}>Edit</Link>{' '}
            <span className="muted">
              {plural(p.likes, 'like')}, {plural(p.builds, 'build')}
            </span>
          </p>
        )}
      />
      <Link className="button" to="/projects/new">
        Publish a project
      </Link>
    </div>
  );
}
