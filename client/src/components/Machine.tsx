import type { Created, ProjectCard } from '@shared/api';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { queries, queryClient } from '../lib/queries';
import { prefersStill } from '../lib/theme';
import { toast } from '../lib/toast';
import { canDraw3D } from '../lib/webgl';
import Pack from './Pack';
import { SafeBoundary } from './SafeBoundary';

const Machine3D = lazy(() => import('../three/Machine3D'));
const PER_ROW = 4;

/** The vending machine on the home page: tap a bag, type its code, or let the machine choose. */
export default function Machine({ projects }: { projects: ProjectCard[] }) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState<number | null>(null);
  const [dispensing, setDispensing] = useState<number | null>(null);
  const [problem, setProblem] = useState('');

  const slots = projects.slice(0, 12).map((project, i) => ({
    project,
    code: `${'ABC'[Math.floor(i / PER_ROW)]}${(i % PER_ROW) + 1}`,
  }));
  const typed = slots.find((s) => s.code === code.toUpperCase());

  const open = (id: number) => navigate(`/projects/${id}`, { viewTransition: true });
  const pick = (id: number) => {
    if (dispensing) return;
    const falls = ready && !prefersStill() && slots.some((s) => s.project.id === id);
    if (!falls) return open(id);
    // The project page loads while the bag falls.
    queryClient.prefetchQuery(queries.project(String(id)));
    setDispensing(id);
  };
  const surprise = async () => {
    try {
      pick((await api<Created>('/projects/random')).id);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
    }
  };

  return (
    <section className="machine" aria-label="Project vending machine">
      {/* With 3D on, this list stays for the keyboard and for screen readers, and the canvas shows the bags. */}
      <ul className={ready ? 'visually-hidden' : 'machine-flat'}>
        {slots.map(({ project, code: slotCode }) => (
          <li key={project.id}>
            <Link
              to={`/projects/${project.id}`}
              aria-label={`${slotCode}, ${project.name}`}
              onFocus={() => setFocused(project.id)}
              onBlur={() => setFocused(null)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                pick(project.id);
              }}
            >
              <Pack project={project} />
              <span className="slot-code">{slotCode}</span>
            </Link>
          </li>
        ))}
      </ul>
      {slots.length > 0 && canDraw3D() && (
        <SafeBoundary>
          <Suspense>
            <Machine3D
              slots={slots}
              highlighted={typed?.project.id ?? focused}
              dispensing={dispensing}
              onPick={(p) => pick(p.id)}
              onDispensed={() => dispensing && open(dispensing)}
              onReady={() => setReady(true)}
            />
          </Suspense>
        </SafeBoundary>
      )}
      <form
        className="machine-panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed) pick(typed.project.id);
          else
            setProblem(
              code ? `${code.toUpperCase()} is empty. Codes go from A1 to C4.` : 'Type a code, like B2.',
            );
        }}
      >
        <label>
          <span className="visually-hidden">Code of a project</span>
          <input
            value={code}
            maxLength={2}
            placeholder="B2"
            autoComplete="off"
            aria-describedby="machine-message"
            onChange={(e) => {
              setCode(e.target.value);
              setProblem('');
            }}
          />
        </label>
        <button type="submit" className="button">
          Get it
        </button>
        <button type="button" className="button button-ghost" onClick={surprise}>
          Surprise me
        </button>
        <p id="machine-message" role="status" dir="auto">
          {problem || typed?.project.name}
        </p>
      </form>
    </section>
  );
}
