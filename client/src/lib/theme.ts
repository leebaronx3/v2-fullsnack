import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
const root = document.documentElement;

export const getTheme = (): Theme => (root.dataset.theme === 'dark' ? 'dark' : 'light');

export function setTheme(theme: Theme): void {
  root.dataset.theme = theme;
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Private windows can refuse storage. The choice then lasts until the page is closed.
  }
}

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(root, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
export const useTheme = () => useSyncExternalStore(subscribe, getTheme);

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
