/**
 * Arena Fighter: two hosts' fighters battle on their own while the viewers'
 * gifts power them. UI-free and deterministic: the server can run stepArena
 * on a fixed tick and stream the state to both lives, and every viewer sees
 * the same fight.
 *
 * - Free gifts (Blow, Kick) do basic moves. Paid gifts do bigger stunts.
 * - Every gift also adds power, which keeps draining; power makes every hit
 *   stronger, so a side has to keep gifting to stay strong, and a side that
 *   gifts twice as fast holds about twice the power.
 * - With nothing queued, a fighter throws a weak jab now and then, so the
 *   fight never stops.
 * - At zero health a fighter is knocked down, the other side scores a KO, and
 *   the fighter gets back up. The match runs until time is up; the last
 *   stretch ("final rush") counts double.
 * - Winner: most KOs, then most damage dealt. Gifters never win anything;
 *   gifts go to the host they're sent to, as normal.
 */

import { addPower, battleGifts, drainPower, inRushAt, MATCH_MS, type GiftKey, type Side, type Tier } from '@/lib/games/battle';

export { MATCH_MS, POWER_CAP, RUSH_MS } from '@/lib/games/battle';
export type { Side, Tier } from '@/lib/games/battle';

export type MoveId = 'jab' | 'blow' | 'kick' | 'double' | 'spin' | 'flying' | 'fire' | 'combo' | 'meteor';

export type Move = {
  id: MoveId;
  /** The shared battle gift that triggers it (none for the automatic jab). */
  key?: GiftKey;
  /** What the viewer taps or sends. */
  gift: string;
  /** What the fighter does. */
  name: string;
  tier: Tier;
  coins: number;
  /** Damage per hit before power and rush. */
  damage: number;
  hits: number;
  ms: number;
  power: number;
};

/** Price, tier and power come from the shared battle gifts. */
const from = (key: GiftKey, gift = battleGifts[key].name) => ({ key, gift, tier: battleGifts[key].tier, coins: battleGifts[key].coins, power: battleGifts[key].power });

export const moves: Record<MoveId, Move> = {
  jab: { id: 'jab', gift: '', name: 'Jab', tier: 'free', coins: 0, power: 0, damage: 1.5, hits: 1, ms: 420 },
  blow: { id: 'blow', ...from('tap1', 'Blow'), name: 'Blow', damage: 2, hits: 1, ms: 380 },
  kick: { id: 'kick', ...from('tap2', 'Kick'), name: 'Kick', damage: 2.5, hits: 1, ms: 460 },
  double: { id: 'double', ...from('rose'), name: 'Double blow', damage: 2.5, hits: 2, ms: 620 },
  spin: { id: 'spin', ...from('applause'), name: 'Spin kick', damage: 7, hits: 1, ms: 680 },
  flying: { id: 'flying', ...from('mic'), name: 'Flying kick', damage: 12, hits: 1, ms: 950 },
  fire: { id: 'fire', ...from('fire'), name: 'Fire punch', damage: 18, hits: 1, ms: 950 },
  combo: { id: 'combo', ...from('crown'), name: 'Combo rush', damage: 7, hits: 5, ms: 1700 },
  meteor: { id: 'meteor', ...from('rocket'), name: 'Meteor drop', damage: 55, hits: 1, ms: 2100 },
};

/** Which move each shared gift triggers in the fight. */
export const moveForGift: Record<GiftKey, MoveId> = { tap1: 'blow', tap2: 'kick', rose: 'double', applause: 'spin', mic: 'flying', fire: 'fire', crown: 'combo', rocket: 'meteor' };

export const giftMoves: MoveId[] = ['blow', 'kick', 'double', 'spin', 'flying', 'fire', 'combo', 'meteor'];

export const MAX_HP = 460;
/** Every 50 power adds another 1× to each hit. */
const POWER_PER_X = 50;
export const DOWN_MS = 1800;
const GETUP_HP = 0.6;
const AUTO_EVERY = 1800;
const GUARD_MS = 2000;
const GUARD_COOLDOWN = 12_000;
const GUARD_TAKES = 0.5;
const MAX_FREE_QUEUED = 2;

export type Action = { move: MoveId; from?: string; startedAt: number; hitsDone: number };

export type Fighter = {
  hp: number;
  power: number;
  kos: number;
  dealt: number;
  queue: { move: MoveId; from?: string }[];
  action?: Action;
  downUntil: number;
  guardUntil: number;
  guardReadyAt: number;
  nextAutoAt: number;
  lastHurtAt: number;
  /** How hard the last hit was, so the screen can make big hits look big. */
  lastHurtDamage: number;
};

export type ArenaEvent =
  | { kind: 'gift'; side: Side; move: MoveId; from?: string; at: number }
  | { kind: 'hit'; side: Side; move: MoveId; damage: number; blocked: boolean; at: number }
  | { kind: 'ko'; side: Side; at: number }
  | { kind: 'guard'; side: Side; at: number };

export type ArenaState = {
  now: number;
  length: number;
  fighters: [Fighter, Fighter];
  events: ArenaEvent[];
  done: boolean;
  winner?: Side | 'draw';
};

const fighter = (offset: number): Fighter => ({
  hp: MAX_HP,
  power: 0,
  kos: 0,
  dealt: 0,
  queue: [],
  downUntil: 0,
  guardUntil: 0,
  guardReadyAt: 0,
  nextAutoAt: 1200 + offset,
  lastHurtAt: -1000,
  lastHurtDamage: 0,
});

export function createArena(length = MATCH_MS): ArenaState {
  return { now: 0, length, fighters: [fighter(0), fighter(700)], events: [], done: false };
}

export const inRush = (s: ArenaState) => inRushAt(s.now, s.length);

const update = (s: ArenaState, side: Side, f: Fighter): ArenaState => ({
  ...s,
  fighters: (side === 0 ? [f, s.fighters[1]] : [s.fighters[0], f]) as [Fighter, Fighter],
});

export function sendGift(s: ArenaState, side: Side, move: MoveId, from?: string): ArenaState {
  if (s.done || move === 'jab') return s;
  const f = s.fighters[side];
  let queue = [...f.queue, { move, from }];
  // Free taps can't pile up forever; paid moves are never dropped.
  const free = queue.filter((q) => moves[q.move].tier === 'free');
  if (free.length > MAX_FREE_QUEUED) {
    const drop = free[0];
    queue = queue.filter((q) => q !== drop);
  }
  const next = update(s, side, { ...f, queue, power: moves[move].key ? addPower(f.power, moves[move].key) : f.power });
  return { ...next, events: [...s.events, { kind: 'gift', side, move, from, at: s.now }] };
}

export function guard(s: ArenaState, side: Side): ArenaState {
  const f = s.fighters[side];
  if (s.done || s.now < f.guardReadyAt || s.now < f.downUntil) return s;
  const next = update(s, side, { ...f, guardUntil: s.now + GUARD_MS, guardReadyAt: s.now + GUARD_COOLDOWN });
  return { ...next, events: [...s.events, { kind: 'guard', side, at: s.now }] };
}

/** When each hit of a move lands, as a share of the move's length. */
export function hitTimes(m: Move) {
  return m.hits === 1 ? [m.id === 'meteor' ? 0.72 : 0.5] : Array.from({ length: m.hits }, (_, i) => 0.25 + (0.6 * i) / (m.hits - 1));
}

export function stepArena(s: ArenaState, dt: number): ArenaState {
  if (s.done) return s;
  const now = Math.min(s.length, s.now + dt);
  let state: ArenaState = { ...s, now };
  const events: ArenaEvent[] = [];

  for (const side of [0, 1] as Side[]) {
    let f = { ...state.fighters[side] };
    let other = { ...state.fighters[side === 0 ? 1 : 0] };
    f.power = drainPower(f.power, dt);

    if (f.downUntil && now >= f.downUntil) {
      f.downUntil = 0;
      f.hp = Math.round(MAX_HP * GETUP_HP);
      f.nextAutoAt = now + 600;
    }
    const down = now < f.downUntil;
    // Nobody starts a move while the other fighter is down, so no gift is wasted on thin air.
    const otherDown = now < other.downUntil;

    if (!down && !otherDown && !f.action) {
      const queued = f.queue[0];
      if (queued) {
        f.action = { move: queued.move, from: queued.from, startedAt: now, hitsDone: 0 };
        f.queue = f.queue.slice(1);
      } else if (now >= f.nextAutoAt) {
        f.action = { move: 'jab', startedAt: now, hitsDone: 0 };
        f.nextAutoAt = now + AUTO_EVERY;
      }
    }

    if (f.action) {
      const m = moves[f.action.move];
      const times = hitTimes(m);
      while (f.action.hitsDone < times.length && now >= f.action.startedAt + times[f.action.hitsDone] * m.ms) {
        f.action = { ...f.action, hitsDone: f.action.hitsDone + 1 };
        if (now < other.downUntil) continue; // can't hit someone who's down
        const blocked = now < other.guardUntil;
        const damage = Math.round(m.damage * (1 + f.power / POWER_PER_X) * (inRush(state) ? 2 : 1) * (blocked ? GUARD_TAKES : 1) * 10) / 10;
        other.hp = Math.max(0, other.hp - damage);
        other.lastHurtAt = now;
        other.lastHurtDamage = damage;
        f.dealt += damage;
        events.push({ kind: 'hit', side, move: m.id, damage, blocked, at: now });
        if (other.hp <= 0) {
          other.downUntil = now + DOWN_MS;
          // A paid move that gets interrupted isn't lost: it plays after they get up.
          const cut = other.action;
          if (cut && moves[cut.move].tier !== 'free' && cut.hitsDone < moves[cut.move].hits) other.queue = [{ move: cut.move, from: cut.from }, ...other.queue];
          other.action = undefined;
          f.kos += 1;
          events.push({ kind: 'ko', side, at: now });
          break;
        }
      }
      if (f.action && now >= f.action.startedAt + m.ms) {
        f.action = undefined;
        if (f.queue.length === 0) f.nextAutoAt = Math.max(f.nextAutoAt, now + 700);
      }
    }

    const fighters = (side === 0 ? [f, other] : [other, f]) as [Fighter, Fighter];
    state = { ...state, fighters };
  }

  state = { ...state, events: events.length ? [...s.events, ...events] : s.events };
  if (now >= s.length) {
    const [a, b] = state.fighters;
    const winner: Side | 'draw' = a.kos !== b.kos ? (a.kos > b.kos ? 0 : 1) : Math.abs(a.dealt - b.dealt) < 1 ? 'draw' : a.dealt > b.dealt ? 0 : 1;
    state = { ...state, done: true, winner };
  }
  return state;
}
