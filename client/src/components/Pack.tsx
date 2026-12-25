import type { Named, ProjectCard } from '@shared/api';
import type { CSSProperties, ReactNode } from 'react';
import { Link, useViewTransitionState } from 'react-router';
import { fileUrl } from '../lib/api';
import { plural } from '../lib/format';
import { flavourOf, motifImage, pipsOf } from '../lib/packArt';

export function Level({ name }: { name: string }) {
  const pips = pipsOf(name);
  return (
    <span className="level">
      {pips > 0 && (
        <span className="pips" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <i key={i} className={i <= pips ? 'on' : undefined} />
          ))}
        </span>
      )}
      {name}
    </span>
  );
}

/** Colours for anything that should match the bag of a project. */
export function flavourStyle(id: number): CSSProperties {
  const { pack, print, inside } = flavourOf(id);
  return { '--pack': pack, '--print': print, '--inside': inside } as CSSProperties;
}

interface PackProps {
  project: { id: number; name: string; level?: Named; cover?: string | null };
  /** A picture that has not been uploaded yet, for the preview in the form. */
  preview?: string;
  /** Joins the bag on this page with the same bag on the next one, so it moves across. */
  shared?: boolean;
}

/** A project drawn as a snack bag. */
export default function Pack({ project, preview, shared = false }: PackProps) {
  const picture = preview ?? (project.cover ? fileUrl(project.cover) : motifImage(project.id));
  return (
    <div
      className="pack"
      style={{ ...flavourStyle(project.id), viewTransitionName: shared ? 'pack' : undefined }}
    >
      <p className="pack-name" dir="auto">
        {project.name || 'Your project'}
      </p>
      <img className="pack-window" src={picture} alt="" loading="lazy" />
      <Level name={project.level?.name ?? 'Level'} />
    </div>
  );
}

function ShelfItem({ project, children }: { project: ProjectCard; children?: ReactNode }) {
  const to = `/projects/${project.id}`;
  const moving = useViewTransitionState(to);
  return (
    <li className="shelf-item">
      <Link to={to} className="shelf-link" viewTransition aria-label={project.name}>
        <Pack project={project} shared={moving} />
      </Link>
      <div className="shelf-edge">
        <span className="price-tag">
          {project.estimatedHours ? `${project.estimatedHours} h` : 'Any time'}
        </span>
      </div>
      <div className="shelf-info">
        <p dir="auto">{project.techs.map((t) => t.name).join(', ')}</p>
        {children ?? (
          <p className="muted">
            by <Link to={`/people/${project.author.username}`}>{project.author.username}</Link>
            {project.likes > 0 && `, ${plural(project.likes, 'like')}`}
          </p>
        )}
      </div>
    </li>
  );
}

interface ShelfProps<P extends ProjectCard> {
  projects: P[];
  renderInfo?: (project: P) => ReactNode;
}
export function Shelf<P extends ProjectCard>({ projects, renderInfo }: ShelfProps<P>) {
  return (
    <ul className="shelf">
      {projects.map((p) => (
        <ShelfItem key={p.id} project={p}>
          {renderInfo?.(p)}
        </ShelfItem>
      ))}
    </ul>
  );
}
