import { useSyncExternalStore } from 'react';

import type { Live } from './types';

// The live that keeps playing in the floating window after you leave it for another part of
// the app. Opening a live (or going live yourself) closes it.

let current: Live | null = null;
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((f) => f());

export const miniLive = {
  show(live: Live) {
    current = live;
    notify();
  },
  close() {
    if (!current) return;
    current = null;
    notify();
  },
};

export function useMiniLive() {
  return useSyncExternalStore(
    (cb) => {
      subscribers.add(cb);
      return () => void subscribers.delete(cb);
    },
    () => current,
    () => current,
  );
}
