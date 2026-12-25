// How a project looks as a snack bag. Used by the flat drawing in the page and by the 3D bags.

export interface Flavour {
  name: string;
  pack: string;
  print: string;
  inside: string;
  food: string;
}

const FLAVOURS: Flavour[] = [
  { name: 'yellow', pack: '#ffcf3f', print: '#0b0f3b', inside: '#fff2cc', food: '#e5322d' },
  { name: 'red', pack: '#d92d20', print: '#ffffff', inside: '#ffcf3f', food: '#7a2b00' },
  { name: 'blue', pack: '#1f4bff', print: '#ffffff', inside: '#bfebff', food: '#ff7a1a' },
  { name: 'green', pack: '#0b7a4b', print: '#ffffff', inside: '#d6f5a8', food: '#0b7a4b' },
  { name: 'pink', pack: '#ff9ec4', print: '#0b0f3b', inside: '#ffffff', food: '#d92d20' },
  { name: 'orange', pack: '#ff7a1a', print: '#0b0f3b', inside: '#ffe3a3', food: '#7a2b00' },
  { name: 'navy', pack: '#14235f', print: '#ffcf3f', inside: '#ffcf3f', food: '#0b0f3b' },
];

/** The flavour comes from the project's id, so a project always looks the same. */
export const flavourOf = (id: number): Flavour => FLAVOURS[id % FLAVOURS.length] as Flavour;

type Motif = (f: Flavour) => string;
const range = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('');

const onionRings: Motif = ({ food }) =>
  [
    [30, 34, 17],
    [66, 26, 12],
    [76, 62, 18],
    [38, 72, 13],
    [10, 60, 9],
    [96, 34, 8],
  ]
    .map(
      ([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${food}" stroke-width="7"/>`,
    )
    .join('');
const ridgedChips: Motif = ({ food, inside }) =>
  [
    [30, 30, -24],
    [70, 38, 18],
    [34, 70, 12],
    [78, 78, -30],
  ]
    .map(
      ([x, y, a]) =>
        `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="22" ry="15" fill="${food}"/><path d="M-15-5q5 5 10 0t10 0 10 0M-15 4q5 5 10 0t10 0 10 0" fill="none" stroke="${inside}" stroke-width="2.500"/></g>`,
    )
    .join('');
const sweets: Motif = ({ food }) =>
  range(12, (i) => {
    const line = Math.floor(i / 4);
    return `<circle cx="${14 + (i % 4) * 25 + (line % 2) * 9}" cy="${20 + line * 30}" r="${i % 3 ? 9 : 12}" fill="${food}" opacity="${i % 2 ? 1 : 0.6}"/>`;
  });
const sticks: Motif = ({ food }) =>
  [8, -12, 4, 16, -7, 11]
    .map(
      (a, i) =>
        `<rect x="${6 + i * 16}" y="${14 + (i % 3) * 7}" width="8" height="62" rx="4" fill="${food}" transform="rotate(${a} ${10 + i * 16} 45)"/>`,
    )
    .join('');
const waffle: Motif = ({ food }) =>
  `<g transform="rotate(12 50 50)" fill="${food}">${range(16, (i) => `<rect x="${6 + (i % 4) * 23}" y="${6 + Math.floor(i / 4) * 23}" width="18" height="18" rx="4"/>`)}</g>`;
const tortillaChips: Motif = ({ food, inside }) =>
  [
    [28, 32, 10],
    [72, 30, -20],
    [50, 72, 34],
    [92, 74, 5],
    [8, 78, -14],
  ]
    .map(
      ([x, y, a]) =>
        `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0-19 20 15H-20Z" fill="${food}" stroke="${food}" stroke-width="7" stroke-linejoin="round"/><g fill="${inside}"><circle r="2" cy="4"/><circle r="2" cx="-9" cy="11"/><circle r="2" cx="8" cy="10"/></g></g>`,
    )
    .join('');

const MOTIFS = [onionRings, ridgedChips, sweets, sticks, waffle, tortillaChips];

/** What shows through the window of the bag when a project has no picture. A complete image address. */
export function motifImage(id: number): string {
  const flavour = flavourOf(id);
  const draw = MOTIFS[id % MOTIFS.length] ?? sweets;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400" preserveAspectRatio="xMidYMid slice"><rect width="100" height="100" fill="${flavour.inside}"/>${draw(flavour)}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PIPS: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };
export const pipsOf = (level: string) => PIPS[level] ?? 0;
