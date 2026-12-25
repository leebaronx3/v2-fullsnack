import { useSyncExternalStore } from 'react';

interface Toast {
  message: string;
  tone: 'info' | 'error';
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function show(next: Toast | null) {
  current = next;
  for (const listener of listeners) listener();
}

/** Can be called from anywhere, not only from a component. */
export function toast(message: string, tone: Toast['tone'] = 'info'): void {
  clearTimeout(timer);
  show({ message, tone });
  timer = setTimeout(() => show(null), tone === 'error' ? 7000 : 3500);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const useToast = () => useSyncExternalStore(subscribe, () => current);
