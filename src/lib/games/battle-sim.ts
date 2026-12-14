/**
 * Demo only: a simulated room on each side of a battle. Real battles get real
 * viewers' gifts from the server; nothing here ships to production logic.
 */
import type { GiftKey, Side } from '@/lib/games/battle';

export const viewerNames = ['Chidi', 'Efua', 'Segun', 'Halima', 'Kojo', 'Wanjiru', 'Olu', 'Thandi', 'Jabari', 'Imani', 'Ngozi', 'Kofi'];

const paidRates: [GiftKey, number][] = [
  ['rose', 0.05],
  ['applause', 0.025],
  ['mic', 0.01],
  ['fire', 0.005],
];

export type SimGift = { side: Side; key: GiftKey; from: string };

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/**
 * Gifts from both rooms over dt milliseconds. `behind` says which side is
 * clearly losing: that room rallies and gifts more, as real rooms do.
 */
export function crowdGifts(dt: number, behind: [boolean, boolean]): SimGift[] {
  const out: SimGift[] = [];
  for (const side of [0, 1] as Side[]) {
    const scale = (dt / 250) * (behind[side] ? 1.4 : 1);
    if (Math.random() < (side === 0 ? 0.42 : 0.5) * scale) out.push({ side, key: Math.random() < 0.5 ? 'tap1' : 'tap2', from: pick(viewerNames) });
    for (const [key, rate] of paidRates) if (Math.random() < rate * scale) out.push({ side, key, from: pick(viewerNames) });
  }
  return out;
}

/** A couple of scripted big moments, so a demo shows the big gifts. */
export const demoScript: (SimGift & { at: number })[] = [
  { at: 40_000, side: 1, key: 'crown', from: 'Kojo' },
  { at: 72_000, side: 0, key: 'rocket', from: 'Chidi' },
];
