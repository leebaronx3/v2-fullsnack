export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(date: string, now = Date.now()): string {
  const seconds = (now - new Date(date).getTime()) / 1000;
  for (const [unit, size] of UNITS) {
    if (seconds >= size) return relative.format(-Math.floor(seconds / size), unit);
  }
  return 'just now';
}

export interface TextPart {
  type: 'text' | 'block' | 'code' | 'link';
  value: string;
}

/** Splits text into plain, inline code, code block and link parts. They are shown as text, never as HTML. */
export function parseText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const pattern = /```[a-z]*\n?([\s\S]+?)```|`([^`\n]+)`|(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]])/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const [whole, block, code, link] = match;
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) });
    if (block !== undefined) parts.push({ type: 'block', value: block.replace(/\n$/, '') });
    else if (code !== undefined) parts.push({ type: 'code', value: code });
    else if (link !== undefined) parts.push({ type: 'link', value: link });
    last = match.index + whole.length;
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) });
  return parts;
}

/** Where to go after signing in. Only a path on this site is accepted. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : '/');
