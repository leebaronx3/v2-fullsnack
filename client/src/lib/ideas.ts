export const REELS = {
  what: [
    'A shared calendar',
    'A tiny marketplace',
    'A habit tracker',
    'A live quiz',
    'A photo wall',
    'A queue manager',
    'A budget planner',
    'A map of places',
    'A booking page',
    'A reading log',
    'A voting board',
    'A recipe box',
    'A lost-and-found',
    'A scoreboard',
    'A chat room',
    'A packing list',
  ],
  who: [
    'for flatmates',
    'for dog walkers',
    'for a football team',
    'for night-shift workers',
    'for a street of neighbours',
    'for one stubborn grandparent',
    'for students before exams',
    'for people learning a language',
    'for a small café',
    'for amateur astronomers',
    'for a wedding',
    'for board game nights',
    'for new parents',
    'for a community garden',
  ],
  twist: [
    'that works offline',
    'where everything expires after a day',
    'with no accounts at all',
    'that updates live on every screen',
    'controlled only from the keyboard',
    'that sends one email a week, never more',
    'where nobody can see who did what',
    'that explains every number it shows',
    'that loads in under a second on a slow phone',
    'where you can undo anything',
    'that reads itself out loud',
    'with one screen and no menus',
  ],
} as const;

export type Reel = keyof typeof REELS;
export type Idea = Record<Reel, string>;
export const REEL_NAMES = Object.keys(REELS) as Reel[];

/** Picks something other than the current value, so a spin always changes the reel. */
export function pickOther<T>(list: readonly T[], current: T | undefined, random = Math.random): T {
  const others = list.filter((x) => x !== current);
  const picked = others[Math.floor(random() * others.length)] ?? list[0];
  if (picked === undefined) throw new Error('Nothing to pick from');
  return picked;
}

export const sentence = ({ what, who, twist }: Idea) => `${what} ${who}, ${twist}.`;

/** A first name for the project: "A tiny marketplace" becomes "Tiny marketplace". */
export const nameFor = ({ what }: Idea) => {
  const name = what.replace(/^An? /, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
};
