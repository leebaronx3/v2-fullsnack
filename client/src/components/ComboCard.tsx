import type { Combo } from '@shared/api';
import { Link } from 'react-router';
import { plural } from '../lib/format';
import Pack from './Pack';

export const comboHours = (combo: Combo) =>
  combo.projects.reduce((sum, p) => sum + (p.estimatedHours ?? 0), 0);

export default function ComboCard({ combo }: { combo: Combo }) {
  const hours = comboHours(combo);
  return (
    <li className="combo-card">
      <Link to={`/combos/${combo.id}`} viewTransition>
        <span className="combo-fan" aria-hidden="true">
          {combo.projects.slice(0, 4).map((p) => (
            <Pack key={p.id} project={p} />
          ))}
        </span>
        <h3 dir="auto">{combo.name}</h3>
      </Link>
      {combo.description && <p dir="auto">{combo.description}</p>}
      <p className="muted">
        {plural(combo.projects.length, 'project')}
        {hours > 0 && `, about ${plural(hours, 'hour')}`}, by{' '}
        <Link to={`/people/${combo.author.username}`}>{combo.author.username}</Link>
      </p>
    </li>
  );
}
