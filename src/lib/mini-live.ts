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

// The live screen that's open right now, if any, so sign-up can close it first: signing up
// is its own screen, with no live playing behind it or in the floating window.
let watching: string | null = null;
let dropNext = false;

export const liveScreen = {
  opened(id: string) {
    watching = id;
  },
  closed(id: string) {
    if (watching === id) watching = null;
  },
  isOpen: () => watching !== null,
  /** The live is closing for sign-up: don't move it into the floating window. */
  dropFloating() {
    dropNext = true;
  },
  takeDrop() {
    const drop = dropNext;
    dropNext = false;
    return drop;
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
