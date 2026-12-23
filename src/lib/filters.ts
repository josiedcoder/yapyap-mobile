import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { FILTER_EFFECT, YapFilters, type FilterLook } from '../../modules/yap-filters';

/**
 * Camera filters: beauty (smooth skin, brighten, sharpen) and a colour look. Applied on the
 * phone to the camera before it's sent, so everyone watching sees them. Kept between lives.
 * Builds without the native module (web, older app versions) simply don't offer them.
 */

export type { FilterLook };
export type Filters = { smooth: number; brighten: number; sharpen: number; look: FilterLook };

export const NO_FILTERS: Filters = { smooth: 0, brighten: 0, sharpen: 0, look: 'none' };
export const LOOKS: FilterLook[] = ['none', 'warm', 'cool', 'vivid', 'film', 'mono', 'rose'];
export const filtersAvailable = !!YapFilters;

const KEY = 'yapyap.filters';
let current = NO_FILTERS;
const listeners = new Set<() => void>();

function push() {
  YapFilters?.setFilter(current.smooth, current.brighten, current.sharpen, current.look);
  listeners.forEach((l) => l());
}

if (YapFilters) {
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<Filters>;
      const num = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : 0);
      current = { smooth: num(saved.smooth), brighten: num(saved.brighten), sharpen: num(saved.sharpen), look: LOOKS.includes(saved.look as FilterLook) ? (saved.look as FilterLook) : 'none' };
      push();
    })
    .catch(() => {});
}

export function setFilters(next: Partial<Filters>) {
  current = { ...current, ...next };
  push();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
}

export function useFilters(): Filters {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

export const filtersOn = (f: Filters) => f.smooth > 0.01 || f.brighten > 0.01 || f.sharpen > 0.01 || f.look !== 'none';

type EffectTrack = { _setVideoEffects?: (names: string[]) => void };

/**
 * Puts the filter on a local camera track (a react-native-webrtc MediaStreamTrack). It stays on
 * for that track; the settings change live. A new track (a flip, the camera turned back on) needs
 * it again.
 */
export function applyFilterEffect(track: unknown) {
  if (!YapFilters) return;
  try {
    (track as EffectTrack | null)?._setVideoEffects?.([FILTER_EFFECT]);
  } catch {
    // An older WebRTC build without video effects: the camera goes out unfiltered.
  }
}
