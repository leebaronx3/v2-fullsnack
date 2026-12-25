import type { BuildSummary, Named } from '@shared/api';
import { Link } from 'react-router';
import { plural, timeAgo } from '../lib/format';
import { Avatar, BuildLinks } from './ui';

interface Props {
  builds: (BuildSummary & { project?: Named })[];
  /** The project of all the builds, when they don't each bring their own. */
  projectId?: number;
}
export default function BuildList({ builds, projectId }: Props) {
  return (
    <ul className="build-list">
      {builds.map((b) => {
        const counts = [
          b.cheers > 0 && plural(b.cheers, 'cheer'),
          b.updates > 0 && plural(b.updates, 'journal update'),
        ].filter(Boolean);
        return (
          <li key={b.id}>
            <Avatar person={b.user} size={44} />
            <div>
              <p>
                <Link to={`/projects/${b.project?.id ?? projectId}/builds/${b.user.username}`}>
                  <strong>{b.user.username}</strong>
                  {b.project ? ' built ' : '’s build'}
                  {b.project && <span dir="auto">{b.project.name}</span>}
                </Link>{' '}
                <span className="muted">
                  {b.finishedAt ? `finished ${timeAgo(b.finishedAt)}` : `started ${timeAgo(b.startedAt)}`}
                </span>
              </p>
              {b.note && <p dir="auto">{b.note}</p>}
              {counts.length > 0 && <p className="muted">{counts.join(', ')}</p>}
              <BuildLinks build={b} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
