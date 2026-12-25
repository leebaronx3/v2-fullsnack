import type { Created, Named } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Shelf } from '../components/Pack';
import { Chip, Field, Pending, Select } from '../components/ui';
import { api } from '../lib/api';
import { plural } from '../lib/format';
import { queries } from '../lib/queries';
import { toast } from '../lib/toast';

const SORTS = { newest: 'Newest', likes: 'Most liked', builds: 'Most built', quickest: 'Quickest to build' };
const list = (value: string | null) => (value ? value.split(',') : []);
// Reads the address itself: the value from useSearchParams can be one render behind
// when two changes come close together.
const live = () => new URLSearchParams(window.location.search);

export function Component() {
  // The address holds the filters, so a search can be shared or returned to with the back button.
  const [params, setParams] = useSearchParams();
  const { data, error, isPlaceholderData, refetch } = useQuery(queries.projects(params.toString()));
  const lookups = useQuery(queries.lookups());
  const [search, setSearch] = useState(params.get('search') ?? '');
  const navigate = useNavigate();

  const update = (name: string, value: string, replace = false) => {
    const next = live();
    if ((next.get(name) ?? '') === value) return;
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== 'page') next.delete('page');
    setParams(next, { replace, preventScrollReset: name !== 'page' });
  };

  const current = params.get('search') ?? '';
  useEffect(() => setSearch(current), [current]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: waits for a pause in typing, and only for that
  useEffect(() => {
    const timer = setTimeout(() => update('search', search.trim(), true), 350);
    return () => clearTimeout(timer);
  }, [search]);

  const checks = (name: string, items: Named[] = []) =>
    items.map(({ id, name: label }) => (
      <Chip
        key={id}
        checked={list(params.get(name)).includes(String(id))}
        onChange={() => {
          const values = list(live().get(name));
          const value = String(id);
          const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
          update(name, next.join(','));
        }}
      >
        {label}
      </Chip>
    ));

  const pick = async () => {
    try {
      navigate(`/projects/${(await api<Created>(`/projects/random?${params}`)).id}`, {
        viewTransition: true,
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
    }
  };

  const filtered = ['search', 'techs', 'levels', 'assets'].some((k) => params.get(k));
  const page = Number(params.get('page')) || 1;
  const go = (n: number) => update('page', n > 1 ? String(n) : '');

  return (
    <div className="page">
      <title>Explore projects | Full Snack</title>
      <h1>Explore projects</h1>
      <div className="explore-top">
        <Field
          label="Search"
          type="search"
          placeholder="Name or description"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Sort by"
          value={params.get('sort') ?? 'newest'}
          onChange={(e) => update('sort', e.target.value === 'newest' ? '' : e.target.value)}
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <button type="button" className="button button-ghost" onClick={pick}>
          Pick one for me
        </button>
      </div>
      <div className="filters">
        <fieldset>
          <legend>Level</legend>
          {checks('levels', lookups.data?.levels)}
        </fieldset>
        <fieldset>
          <legend>Includes</legend>
          <Chip
            checked={params.get('assets') === '1'}
            onChange={(e) => update('assets', e.target.checked ? '1' : '')}
          >
            Assets file
          </Chip>
        </fieldset>
        <fieldset>
          <legend>Uses all of</legend>
          {checks('techs', lookups.data?.techs)}
        </fieldset>
      </div>

      {!data && <Pending error={error} onRetry={refetch} />}
      {data && (
        <div className={isPlaceholderData ? 'stale' : undefined}>
          <p className="result-count" role="status">
            <span>{plural(data.total, 'project')}</span>
            {filtered && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setSearch('');
                  setParams({}, { preventScrollReset: true });
                }}
              >
                Clear filters
              </button>
            )}
          </p>
          {data.items.length > 0 ? (
            <Shelf projects={data.items} />
          ) : (
            <p className="empty">
              {filtered ? 'No project matches all of these. Try removing a technology.' : 'No projects yet.'}
            </p>
          )}
          {data.pages > 1 && (
            <nav className="pages" aria-label="Pages">
              <button
                type="button"
                className="button button-ghost"
                disabled={page <= 1}
                onClick={() => go(page - 1)}
              >
                Previous
              </button>
              <span>
                Page {page} of {data.pages}
              </span>
              <button
                type="button"
                className="button button-ghost"
                disabled={page >= data.pages}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
