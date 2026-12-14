/**
 * Street Race: two hosts' vehicles race through Lagos for two minutes and the
 * viewers' gifts drive them. Built on the shared battle system (battle.ts):
 * same gifts, prices and power as Arena Fighter; here a gift is a boost.
 *
 * - Everyone cruises at a base speed; power from gifts makes you faster, and
 *   it keeps draining, so a side has to keep gifting.
 * - Paid gifts give timed boosts (nitro, ramp jump, fire exhaust, rocket turbo).
 *   Crown drops an oil slick that slows the other side unless they're shielded.
 * - Free taps (Honk, Rev) give a small push.
 * - Hosts get a free Shield against slicks.
 * - Final lap (last 20 s): boosts count double.
 * - Furthest when time runs out wins. Gifters never win anything.
 *
 * Pure and deterministic: the server can run stepRace for both lives.
 */
import { addPower, battleGifts, drainPower, inRushAt, MATCH_MS, type GiftKey, type Side, type Tier } from '@/lib/games/battle';

export type BoostId = 'honk' | 'rev' | 'spark' | 'nitro' | 'ramp' | 'flame' | 'slick' | 'rocket';

export type Boost = {
  id: BoostId;
  key: GiftKey;
  gift: string;
  name: string;
  tier: Tier;
  coins: number;
  /** Speed multiplier while it lasts. */
  mult: number;
  ms: number;
  /** Instant push in metres (free taps). */
  push?: number;
  /** Slows the other side, unless they're shielded. */
  slowOther?: { mult: number; ms: number };
  shieldMs?: number;
  jump?: boolean;
};

const from = (key: GiftKey, gift = battleGifts[key].name) => ({ key, gift, tier: battleGifts[key].tier, coins: battleGifts[key].coins });

export const boosts: Record<BoostId, Boost> = {
  honk: { id: 'honk', ...from('tap1', 'Honk'), name: 'Honk', mult: 1, ms: 0, push: 3 },
  rev: { id: 'rev', ...from('tap2', 'Rev'), name: 'Rev', mult: 1, ms: 0, push: 3 },
  spark: { id: 'spark', ...from('rose'), name: 'Nitro spark', mult: 1.3, ms: 1500 },
  nitro: { id: 'nitro', ...from('applause'), name: 'Nitro', mult: 1.5, ms: 2500 },
  ramp: { id: 'ramp', ...from('mic'), name: 'Ramp jump', mult: 1.8, ms: 3000, jump: true },
  flame: { id: 'flame', ...from('fire'), name: 'Fire exhaust', mult: 2.1, ms: 3000 },
  slick: { id: 'slick', ...from('crown'), name: 'Oil slick', mult: 1.4, ms: 2500, slowOther: { mult: 0.45, ms: 3500 } },
  rocket: { id: 'rocket', ...from('rocket'), name: 'Rocket turbo', mult: 2.8, ms: 4000, shieldMs: 6000 },
};

export const boostForGift: Record<GiftKey, BoostId> = { tap1: 'honk', tap2: 'rev', rose: 'spark', applause: 'nitro', mic: 'ramp', fire: 'flame', crown: 'slick', rocket: 'rocket' };
export const giftBoosts: BoostId[] = ['honk', 'rev', 'spark', 'nitro', 'ramp', 'flame', 'slick', 'rocket'];

/** Cruising speed in metres a second (about 115 km/h). */
export const BASE_SPEED = 32;
export const LAP_M = 1200;
/** Every 220 power adds another 1× to speed. */
const POWER_PER_X = 220;
/** How quickly speed catches up with the target (per second). */
const ACCEL = 2.2;
const MAX_EXTRA = 2.6;
const SHIELD_MS = 3000;
const SHIELD_COOLDOWN = 12_000;
const JUMP_MS = 900;

export type Effect = { boost: BoostId; mult: number; start: number; until: number; from?: string };

export type Racer = {
  dist: number;
  speed: number;
  power: number;
  effects: Effect[];
  slowUntil: number;
  slowMult: number;
  shieldUntil: number;
  shieldReadyAt: number;
  jumpStart: number;
};

export type RaceEvent =
  | { kind: 'gift'; side: Side; boost: BoostId; from?: string; at: number }
  | { kind: 'slick'; side: Side; from?: string; blocked: boolean; at: number }
  | { kind: 'pass'; side: Side; at: number }
  | { kind: 'lap'; side: Side; lap: number; at: number }
  | { kind: 'shield'; side: Side; at: number };

export type RaceState = {
  now: number;
  length: number;
  racers: [Racer, Racer];
  leader: Side;
  events: RaceEvent[];
  done: boolean;
  winner?: Side | 'draw';
};

const racer = (): Racer => ({ dist: 0, speed: BASE_SPEED, power: 0, effects: [], slowUntil: 0, slowMult: 1, shieldUntil: 0, shieldReadyAt: 0, jumpStart: -10_000 });

export function createRace(length = MATCH_MS): RaceState {
  return { now: 0, length, racers: [racer(), racer()], leader: 0, events: [], done: false };
}

export const inFinalLap = (s: RaceState) => inRushAt(s.now, s.length);
export const isJumping = (r: Racer, now: number) => now - r.jumpStart < JUMP_MS;
export const jumpProgress = (r: Racer, now: number) => Math.min(1, Math.max(0, (now - r.jumpStart) / JUMP_MS));

const put = (s: RaceState, side: Side, r: Racer): [Racer, Racer] => (side === 0 ? [r, s.racers[1]] : [s.racers[0], r]);

export function sendBoost(s: RaceState, side: Side, id: BoostId, giver?: string): RaceState {
  if (s.done) return s;
  const b = boosts[id];
  const rush = inFinalLap(s);
  let r: Racer = { ...s.racers[side], power: addPower(s.racers[side].power, b.key) };
  const events: RaceEvent[] = [{ kind: 'gift', side, boost: id, from: giver, at: s.now }];
  if (b.push) r.dist += b.push * (rush ? 2 : 1);
  if (b.ms) {
    // In the final lap a boost's extra speed counts double.
    const mult = 1 + (b.mult - 1) * (rush ? 2 : 1);
    const live = r.effects.filter((e) => e.until > s.now);
    // The same boost sent again runs after the current one instead of being wasted under the speed cap.
    const sameEnds = Math.max(s.now, ...live.filter((e) => e.boost === id).map((e) => e.until));
    r.effects = [...live, { boost: id, mult, start: sameEnds, until: sameEnds + b.ms, from: giver }];
  }
  if (b.shieldMs) r.shieldUntil = Math.max(r.shieldUntil, s.now + b.shieldMs);
  if (b.jump) r.jumpStart = s.now;
  let racers = put(s, side, r);
  if (b.slowOther) {
    const otherSide: Side = side === 0 ? 1 : 0;
    const o = racers[otherSide];
    const blocked = s.now < o.shieldUntil;
    events.push({ kind: 'slick', side: otherSide, from: giver, blocked, at: s.now });
    if (!blocked) {
      const slowed: Racer = { ...o, slowUntil: s.now + b.slowOther.ms, slowMult: b.slowOther.mult };
      racers = otherSide === 0 ? [slowed, racers[1]] : [racers[0], slowed];
    }
  }
  return { ...s, racers, events: [...s.events, ...events] };
}

/** The host's free shield: blocks oil slicks for a few seconds. */
export function shield(s: RaceState, side: Side): RaceState {
  const r = s.racers[side];
  if (s.done || s.now < r.shieldReadyAt) return s;
  const racers = put(s, side, { ...r, shieldUntil: Math.max(r.shieldUntil, s.now + SHIELD_MS), shieldReadyAt: s.now + SHIELD_COOLDOWN });
  return { ...s, racers, events: [...s.events, { kind: 'shield', side, at: s.now }] };
}

export function targetSpeed(r: Racer, now: number) {
  const extra = Math.min(MAX_EXTRA, r.effects.filter((e) => e.start <= now && e.until > now).reduce((n, e) => n + (e.mult - 1), 0));
  return BASE_SPEED * (1 + r.power / POWER_PER_X) * (1 + extra) * (now < r.slowUntil ? r.slowMult : 1);
}

export function stepRace(s: RaceState, dt: number): RaceState {
  if (s.done) return s;
  const now = Math.min(s.length, s.now + dt);
  const events: RaceEvent[] = [];
  const racers = s.racers.map((r0, i) => {
    const r: Racer = { ...r0, power: drainPower(r0.power, dt), effects: r0.effects.filter((e) => e.until > now) };
    r.speed += (targetSpeed(r, now) - r.speed) * Math.min(1, (ACCEL * dt) / 1000);
    const before = Math.floor(r.dist / LAP_M);
    r.dist += (r.speed * dt) / 1000;
    const after = Math.floor(r.dist / LAP_M);
    if (after > before) events.push({ kind: 'lap', side: i as Side, lap: after + 1, at: now });
    return r;
  }) as [Racer, Racer];

  // A pass only counts once the new leader is clearly ahead.
  let leader = s.leader;
  const other: Side = leader === 0 ? 1 : 0;
  if (racers[other].dist > racers[leader].dist + 0.5) {
    leader = other;
    events.push({ kind: 'pass', side: leader, at: now });
  }

  let next: RaceState = { ...s, now, racers, leader, events: events.length ? [...s.events, ...events] : s.events };
  if (now >= s.length) {
    const gap = racers[0].dist - racers[1].dist;
    next = { ...next, done: true, winner: Math.abs(gap) < 1 ? 'draw' : gap > 0 ? 0 : 1 };
  }
  return next;
}
