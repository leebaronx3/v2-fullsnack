import { describe, expect, it } from 'vitest'
import { parseText, plural, safeNext, timeAgo } from './format'

describe('parseText', () => {
  it('separates code, blocks and links from text', () => {
    expect(parseText('Use `x` or\n```js\na < b\n```see https://a.dev/b.')).toEqual([
      { type: 'text', value: 'Use ' },
      { type: 'code', value: 'x' },
      { type: 'text', value: ' or\n' },
      { type: 'block', value: 'a < b' },
      { type: 'text', value: 'see ' },
      { type: 'link', value: 'https://a.dev/b' },
      { type: 'text', value: '.' }
    ])
  })
  it('never makes a link out of another protocol', () => {
    expect(parseText('javascript:alert(1)')).toEqual([{ type: 'text', value: 'javascript:alert(1)' }])
  })
})

it('safeNext stays on this site', () => {
  expect(safeNext('/shelf')).toBe('/shelf')
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '', null]) expect(safeNext(bad)).toBe('/')
})

it('timeAgo and plural read naturally', () => {
  const now = Date.parse('2026-01-10T12:00:00Z')
  expect(timeAgo('2026-01-10T11:59:50Z', now)).toBe('just now')
  expect(timeAgo('2026-01-09T11:00:00Z', now)).toBe('yesterday')
  expect(timeAgo('2026-01-10T09:00:00Z', now)).toBe('3 hours ago')
  expect(plural(1, 'hour')).toBe('1 hour')
  expect(plural(3, 'hour')).toBe('3 hours')
})
