import type { Profile, Stamp } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  ChefHat,
  Cookie,
  Flame,
  HandHeart,
  MessagesSquare,
  Repeat,
  Shapes,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Shelf } from '../components/Pack';
import { Avatar, BuildLinks, OutLink, Pending, RichText } from '../components/ui';
import { plural, timeAgo } from '../lib/format';
import { queries } from '../lib/queries';
import { useUser } from '../lib/session';

const ICONS: Record<string, typeof Award> = {
  'first-bite': Cookie,
  regular: Repeat,
  'extra-hot': Flame,
  'mixed-bag': Shapes,
  'open-kitchen': BookOpen,
  chef: ChefHat,
  'good-company': MessagesSquare,
  'crowd-pleaser': HandHeart,
};

function StampBadge({ stamp }: { stamp: Stamp }) {
  const Icon = ICONS[stamp.id] ?? Award;
  return (
    <li className={stamp.earned ? 'stamp earned' : 'stamp'}>
      <span className="stamp-seal" aria-hidden="true">
        <Icon size={30} strokeWidth={2.2} />
      </span>
      <strong>{stamp.name}</strong>
      <span>{stamp.how}</span>
      <span className="muted">{stamp.earned ? 'Earned' : `${stamp.value} of ${stamp.goal}`}</span>
    </li>
  );
}

const DAY = 86_400_000;
const WEEKS = 26;
const CELL = 14;

/** One square per day for half a year, with a column for each week. */
function Activity({ activity }: { activity: Profile['activity'] }) {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const start = today.getTime() - (today.getUTCDay() + (WEEKS - 1) * 7) * DAY;
  const days = Array.from({ length: Math.round((today.getTime() - start) / DAY) + 1 }, (_, i) => {
    const date = new Date(start + i * DAY).toISOString().slice(0, 10);
    return { date, count: activity[date] ?? 0, x: Math.floor(i / 7) * CELL, y: (i % 7) * CELL };
  });
  const active = days.filter((d) => d.count);
  const total = active.reduce((sum, d) => sum + d.count, 0);
  const summary = `${plural(total, 'action')} on ${plural(active.length, 'day')} in the last ${WEEKS} weeks`;
  return (
    <figure className="activity">
      <svg viewBox={`0 0 ${WEEKS * CELL - 3} ${7 * CELL - 3}`} role="img" aria-label={summary}>
        {days.map(({ date, count, x, y }) => (
          <rect
            key={date}
            x={x}
            y={y}
            width={CELL - 3}
            height={CELL - 3}
            rx="3"
            className={`heat-${Math.min(count, 4)}`}
          >
            <title>{`${date}: ${plural(count, 'action')}`}</title>
          </rect>
        ))}
      </svg>
      <figcaption>{summary}</figcaption>
    </figure>
  );
}

export function Component() {
  const { username = '' } = useParams();
  const user = useUser();
  const { data: person, error, refetch } = useQuery(queries.profile(username));
  if (!person) return <Pending error={error} onRetry={refetch} />;
  const earned = person.stamps.filter((s) => s.earned).length;

  return (
    <div className="page">
      <title>{`${person.username} | Full Snack`}</title>
      <div className="profile-head">
        <Avatar person={person} size={120} />
        <div>
          <h1>{person.username}</h1>
          {person.occupation && <p>{person.occupation}</p>}
          {person.bio && <RichText text={person.bio} />}
          <p className="links">
            {person.githubUrl && <OutLink href={person.githubUrl}>GitHub</OutLink>}
            {user?.id === person.id && <Link to="/settings">Edit your profile</Link>}
          </p>
        </div>
        <Activity activity={person.activity} />
      </div>
      <section className="section">
        <h2>
          Stamps, {earned} of {person.stamps.length}
        </h2>
        <ul className="stamps">
          {person.stamps
            .toSorted((a, b) => Number(b.earned) - Number(a.earned))
            .map((s) => (
              <StampBadge key={s.id} stamp={s} />
            ))}
        </ul>
      </section>
      <section className="section">
        <h2>Finished builds</h2>
        {person.builds.length === 0 && <p className="muted">None yet.</p>}
        <ul className="build-list">
          {person.builds.map((b) => (
            <li key={b.id}>
              <div>
                <p>
                  <Link to={`/projects/${b.project.id}/builds/${person.username}`} dir="auto">
                    {b.project.name}
                  </Link>{' '}
                  {b.finishedAt && <span className="muted">finished {timeAgo(b.finishedAt)}</span>}
                </p>
                {b.note && <p dir="auto">{b.note}</p>}
                <BuildLinks build={b} />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="section">
        <h2>Published projects</h2>
        {person.projects.length ? <Shelf projects={person.projects} /> : <p className="muted">None yet.</p>}
      </section>
    </div>
  );
}
