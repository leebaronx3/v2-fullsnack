export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const UNITS = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function timeAgo(date, now = Date.now()) {
  const seconds = (now - new Date(date).getTime()) / 1000
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return relative.format(-Math.floor(seconds / size), unit)
  }
  return 'just now'
}

// Splits text into plain, inline code, code block and link parts. The parts are rendered as text, never as HTML.
export function parseText(text) {
  const parts = []
  const pattern = /```[a-z]*\n?([\s\S]+?)```|`([^`\n]+)`|(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]])/g
  let last = 0
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) })
    if (match[1] !== undefined) parts.push({ type: 'block', value: match[1].replace(/\n$/, '') })
    else if (match[2] !== undefined) parts.push({ type: 'code', value: match[2] })
    else parts.push({ type: 'link', value: match[3] })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })
  return parts
}

// Where to go after signing in. Only a path on this site is accepted.
export const safeNext = next => (/^\/(?![/\\])/.test(next || '') ? next : '/')
