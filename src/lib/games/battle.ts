/**
 * The shared gift-battle system. Every battle look (Arena Fighter, Street
 * Race, and later tug of war, penalties…) uses the same gifts, prices, power,
 * clock and final rush; only what a gift *does* on screen changes. UI-free,
 * so the server can run it.
 */

export type Side = 0 | 1;
export type Tier = 'free' | 'gift' | 'stunt' | 'big';
/** tap1/tap2 are the two free taps; their names change per battle (Blow/Kick, Honk/Rev). */
export type GiftKey = 'tap1' | 'tap2' | 'rose' | 'applause' | 'mic' | 'fire' | 'crown' | 'rocket';

export type BattleGift = { key: GiftKey; name: string; coins: number; tier: Tier; power: number };

export const battleGifts: Record<GiftKey, BattleGift> = {
  tap1: { key: 'tap1', name: 'Tap', coins: 0, tier: 'free', power: 1 },
  tap2: { key: 'tap2', name: 'Tap', coins: 0, tier: 'free', power: 1 },
  rose: { key: 'rose', name: 'Rose', coins: 1, tier: 'gift', power: 4 },
  applause: { key: 'applause', name: 'Applause', coins: 5, tier: 'gift', power: 8 },
  mic: { key: 'mic', name: 'Microphone', coins: 20, tier: 'stunt', power: 18 },
  fire: { key: 'fire', name: 'Fire', coins: 50, tier: 'stunt', power: 30 },
  crown: { key: 'crown', name: 'Crown', coins: 199, tier: 'big', power: 70 },
  rocket: { key: 'rocket', name: 'Rocket', coins: 999, tier: 'big', power: 150 },
};

export const giftKeys = Object.keys(battleGifts) as GiftKey[];

export const MATCH_MS = 120_000;
export const RUSH_MS = 20_000;
/** Free taps per viewer: one every 1.5 s (enforced on the server in the real thing). */
export const FREE_COOLDOWN = 1500;

/**
 * Power drains by this share every second, so it settles in proportion to how
 * fast a side gifts. Free taps add a little; paid gifts add a lot and it lasts
 * for a while, so big gifts matter more than a crowd of free taps.
 */
export const POWER_DRAIN = 0.06;
export const POWER_CAP = 400;

export const drainPower = (power: number, dtMs: number) => Math.max(0, power * (1 - (POWER_DRAIN * dtMs) / 1000));
export const addPower = (power: number, key: GiftKey) => Math.min(POWER_CAP, power + battleGifts[key].power);
export const inRushAt = (now: number, length: number) => length - now <= RUSH_MS;

/** Each side's top paying gifter, from a list of gifts. */
export function topFans(gifts: { side: Side; key: GiftKey; from?: string }[]) {
  const sums: Record<string, number>[] = [{}, {}];
  for (const g of gifts) {
    const coins = battleGifts[g.key].coins;
    if (g.from && coins) sums[g.side][g.from] = (sums[g.side][g.from] ?? 0) + coins;
  }
  return sums.map((s) => {
    const top = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
    return top ? { name: top[0], coins: top[1] } : undefined;
  });
}
