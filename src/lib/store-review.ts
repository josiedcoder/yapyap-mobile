import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Asks for an App Store / Play rating after a few good moments (a won game, a live watched for a
 * while), at most once every 120 days. Apple and Google decide whether the prompt really shows.
 */

// Builds made before the native module was added (an over-the-air update can reach them) skip it.
let StoreReview: typeof import('expo-store-review') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  StoreReview = require('expo-store-review');
} catch {
  StoreReview = null;
}

const KEY = 'yapliveReview';
const MOMENTS_NEEDED = 3;
const GAP_DAYS = 120;

type State = { moments: number; askedAt: number | null };

async function load(): Promise<State> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { moments: 0, askedAt: null, ...JSON.parse(raw) };
  } catch {}
  return { moments: 0, askedAt: null };
}

/** A happy moment: counts toward asking, and asks once there have been enough. */
export async function goodMoment(weight = 1) {
  if (Platform.OS === 'web' || !StoreReview) return;
  const s = await load();
  if (s.askedAt && Date.now() - s.askedAt < GAP_DAYS * 86_400_000) return;
  s.moments += weight;
  if (s.moments >= MOMENTS_NEEDED) {
    try {
      if ((await StoreReview.isAvailableAsync()) && (await StoreReview.hasAction())) {
        // Let the screen settle first (a game's end card, leaving a live).
        setTimeout(() => void StoreReview?.requestReview().catch(() => {}), 1500);
        s.moments = 0;
        s.askedAt = Date.now();
      }
    } catch {}
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
}
