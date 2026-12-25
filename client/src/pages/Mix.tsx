import { Lock, LockOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { type Idea, nameFor, pickOther, REEL_NAMES, REELS, type Reel, sentence } from '../lib/ideas';
import { prefersStill } from '../lib/theme';

const LABELS: Record<Reel, string> = { what: 'What', who: 'Who', twist: 'Twist' };
const FIRST: Idea = { what: 'A queue manager', who: 'for dog walkers', twist: 'with no accounts at all' };

/** What the project form starts with when an idea is written up. */
export interface Draft {
  name: string;
  description: string;
}

export function Component() {
  const navigate = useNavigate();
  const [idea, setIdea] = useState<Idea>(FIRST);
  const [locked, setLocked] = useState<Partial<Record<Reel, boolean>>>({});
  const [spinning, setSpinning] = useState<Partial<Record<Reel, boolean>>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const busy = Object.values(spinning).some(Boolean);
  const free = REEL_NAMES.filter((r) => !locked[r]);
  const spin = () => {
    timers.current = free.map((reel, i) => {
      const stop = () => {
        setIdea((current) => ({ ...current, [reel]: pickOther<string>(REELS[reel], current[reel]) }));
        setSpinning((s) => ({ ...s, [reel]: false }));
      };
      return setTimeout(stop, prefersStill() ? 0 : 650 + i * 380);
    });
    setSpinning(Object.fromEntries(free.map((r) => [r, !prefersStill()])));
  };
  const draft: Draft = { name: nameFor(idea).slice(0, 30), description: sentence(idea) };

  return (
    <div className="mix">
      <title>Mix an idea | Full Snack</title>
      <div className="page">
        <h1>Mix an idea</h1>
        <p className="lead">Lock the parts you like and spin the rest.</p>
        <div className="reels">
          {REEL_NAMES.map((reel) => (
            <div key={reel} className={spinning[reel] ? 'reel spinning' : 'reel'}>
              <div className="reel-window" aria-hidden={spinning[reel]}>
                {spinning[reel] ? (
                  <div className="reel-strip">
                    {[...REELS[reel], ...REELS[reel]].map((text, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: the strip is the same list twice and never changes
                      <span key={i}>{text}</span>
                    ))}
                  </div>
                ) : (
                  <p>{idea[reel]}</p>
                )}
              </div>
              <button
                type="button"
                className="lock"
                aria-pressed={Boolean(locked[reel])}
                aria-label={`Keep “${LABELS[reel]}”`}
                onClick={() => setLocked({ ...locked, [reel]: !locked[reel] })}
              >
                {locked[reel] ? <Lock size={18} /> : <LockOpen size={18} />}
                {locked[reel] ? 'Locked' : 'Lock'}
              </button>
            </div>
          ))}
        </div>
        <p className="visually-hidden" role="status">
          {busy ? '' : sentence(idea)}
        </p>
        <div className="actions">
          <button
            type="button"
            className="button button-large"
            disabled={busy || !free.length}
            onClick={spin}
          >
            {free.length ? 'Spin' : 'Unlock a reel to spin'}
          </button>
          <button
            type="button"
            className="button button-large button-ghost"
            disabled={busy}
            onClick={() => navigate('/projects/new', { state: draft })}
          >
            Write it up as a project
          </button>
        </div>
        <p>
          {(REELS.what.length * REELS.who.length * REELS.twist.length).toLocaleString('en')} ideas in here.
        </p>
      </div>
    </div>
  );
}
