import { useQuery } from '@tanstack/react-query';
import { type KeyboardEvent, type RefObject, useDeferredValue, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { queries } from '../lib/queries';

interface Result {
  group: string;
  label: string;
  to: string;
}

const PAGES: Result[] = [
  { group: 'Go to', label: 'Explore projects', to: '/explore' },
  { group: 'Go to', label: 'Combos', to: '/combos' },
  { group: 'Go to', label: 'Mix an idea', to: '/mix' },
  { group: 'Go to', label: 'My shelf', to: '/shelf' },
  { group: 'Go to', label: 'Publish a project', to: '/projects/new' },
];

/** Search over projects, people, technologies and combos. Opens with Ctrl+K, Cmd+K or "/". */
export default function QuickSearch({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const q = useDeferredValue(text.trim());
  const { data, isFetching } = useQuery({ ...queries.search(q), enabled: q !== '' });
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, select, dialog');
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        if (!dialog.current?.open) dialog.current?.showModal();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dialog]);

  const results: Result[] =
    q && data
      ? [
          ...data.projects.map((p) => ({ group: 'Projects', label: p.name, to: `/projects/${p.id}` })),
          ...data.combos.map((c) => ({ group: 'Combos', label: c.name, to: `/combos/${c.id}` })),
          ...data.techs.map((t) => ({ group: 'Technologies', label: t.name, to: `/explore?techs=${t.id}` })),
          ...data.people.map((p) => ({ group: 'People', label: p.username, to: `/people/${p.username}` })),
        ]
      : PAGES;
  const current = Math.min(active, results.length - 1);

  const open = (result: Result | undefined) => {
    if (!result) return;
    dialog.current?.close();
    navigate(result.to);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      setActive((current + step + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(results[current]);
    }
  };

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a dialog; the click is for the area around it
    <dialog
      ref={dialog}
      className="quick-search"
      aria-label="Search everything"
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      onClose={() => {
        setText('');
        setActive(0);
      }}
    >
      <input
        type="search"
        role="combobox"
        aria-label="Search projects, people, technologies and combos"
        aria-expanded="true"
        aria-controls="quick-results"
        aria-activedescendant={results.length ? `quick-${current}` : undefined}
        placeholder="Search projects, people, technologies…"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <div id="quick-results" role="listbox" aria-label="Results">
        {results.map((r, i) => (
          <div key={r.to}>
            {r.group !== results[i - 1]?.group && <p className="quick-group">{r.group}</p>}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard moves through the list from the input */}
            <div
              id={`quick-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === current}
              className="quick-result"
              onPointerMove={() => setActive(i)}
              onClick={() => open(r)}
            >
              <span dir="auto">{r.label}</span>
            </div>
          </div>
        ))}
        {q && !results.length && !isFetching && <p className="quick-group">Nothing matches “{q}”.</p>}
      </div>
    </dialog>
  );
}
