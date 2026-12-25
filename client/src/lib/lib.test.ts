import type { Project } from '@shared/api';
import { describe, expect, it } from 'vitest';
import { parseText, plural, safeNext, timeAgo } from './format';
import { nameFor, pickOther, REELS, sentence } from './ideas';
import { projectReadme } from './readme';

describe('parseText', () => {
  it('separates code, blocks and links from text', () => {
    expect(parseText('Use `x` or\n```js\na < b\n```see https://a.dev/b.')).toEqual([
      { type: 'text', value: 'Use ' },
      { type: 'code', value: 'x' },
      { type: 'text', value: ' or\n' },
      { type: 'block', value: 'a < b' },
      { type: 'text', value: 'see ' },
      { type: 'link', value: 'https://a.dev/b' },
      { type: 'text', value: '.' },
    ]);
  });
  it('never makes a link out of another protocol', () => {
    expect(parseText('javascript:alert(1)')).toEqual([{ type: 'text', value: 'javascript:alert(1)' }]);
  });
});

it('safeNext stays on this site', () => {
  expect(safeNext('/shelf')).toBe('/shelf');
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '', null])
    expect(safeNext(bad)).toBe('/');
});

it('timeAgo and plural read naturally', () => {
  const now = Date.parse('2026-01-10T12:00:00Z');
  expect(timeAgo('2026-01-10T11:59:50Z', now)).toBe('just now');
  expect(timeAgo('2026-01-09T11:00:00Z', now)).toBe('yesterday');
  expect(plural(1, 'hour')).toBe('1 hour');
  expect(plural(3, 'reply', 'replies')).toBe('3 replies');
});

it('a spin always changes the reel', () => {
  for (const current of REELS.what) expect(pickOther(REELS.what, current)).not.toBe(current);
  const idea = { what: 'A live quiz', who: 'for a wedding', twist: 'with no accounts at all' };
  expect(sentence(idea)).toBe('A live quiz for a wedding, with no accounts at all.');
  expect(nameFor(idea)).toBe('Live quiz');
});

it('the README lists the steps as a checklist and leaves out what is missing', () => {
  const project = {
    name: 'Chess Clock',
    description: null,
    techs: [{ id: 1, name: 'CSS' }],
    steps: [{ id: 1, title: 'Two timers' }],
    level: { id: 1, name: 'Easy' },
    estimatedHours: null,
    author: { id: 1, username: 'omri', avatar: null },
  } as unknown as Project;
  const text = projectReadme(project, 'https://site.test/projects/5');
  expect(text).toContain('- [ ] Two timers');
  expect(text).toContain('Easy level. Based on [Chess Clock](https://site.test/projects/5) by omri');
  expect(text).not.toContain('null');
  expect(projectReadme({ ...project, steps: [] }, '')).not.toContain('## Steps');
});
