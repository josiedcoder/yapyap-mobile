/**
 * Turns the arena's fight state into movement. Each move is a short timeline
 * of skeleton poses (fighter-rig.ts); the fighter steps into punches with
 * planted feet, follows through past the target and settles back. Hit
 * reactions scale with how hard the hit was, and knockdowns buckle, fall,
 * lie dazed and get back up. Client-only; the server never needs this.
 */
import type { Expression, Joints } from '@/components/fighter';
import { mixSpec, solve, specs, type PoseSpec, type SpecName } from '@/components/fighter-rig';
import { DOWN_MS, moves, type Fighter as FighterState, type MoveId } from '@/lib/games/arena';

type Ease = 'inout' | 'back' | 'in';
/** t: share of the move (0–1). x: step/jump forward in body units. y: height off the floor in body units. */
type Key = { t: number; pose: SpecName; x?: number; y?: number; ease?: Ease };

const timelines: Record<MoveId, Key[]> = {
  jab: [{ t: 0, pose: 'idle' }, { t: 0.3, pose: 'windup' }, { t: 0.5, pose: 'jab', x: 14, ease: 'back' }, { t: 0.72, pose: 'jab', x: 13 }, { t: 1, pose: 'idle' }],
  blow: [{ t: 0, pose: 'idle' }, { t: 0.28, pose: 'windup' }, { t: 0.48, pose: 'jab', x: 15, ease: 'back' }, { t: 0.72, pose: 'jab', x: 14 }, { t: 1, pose: 'idle' }],
  kick: [{ t: 0, pose: 'idle' }, { t: 0.26, pose: 'chamber', x: 6 }, { t: 0.5, pose: 'kick', x: 13, ease: 'back' }, { t: 0.74, pose: 'kick', x: 11 }, { t: 0.88, pose: 'chamber', x: 4 }, { t: 1, pose: 'idle' }],
  double: [{ t: 0, pose: 'idle' }, { t: 0.22, pose: 'jab', x: 14, ease: 'back' }, { t: 0.38, pose: 'idle', x: 11 }, { t: 0.62, pose: 'windupBack', x: 8 }, { t: 0.85, pose: 'cross', x: 17, ease: 'back' }, { t: 0.93, pose: 'cross', x: 15 }, { t: 1, pose: 'idle' }],
  spin: [{ t: 0, pose: 'idle' }, { t: 0.2, pose: 'windupBack' }, { t: 0.34, pose: 'chamber', x: 7 }, { t: 0.5, pose: 'highkick', x: 14, ease: 'back' }, { t: 0.74, pose: 'highkick', x: 13 }, { t: 0.88, pose: 'chamber', x: 6 }, { t: 1, pose: 'idle' }],
  flying: [{ t: 0, pose: 'idle' }, { t: 0.15, pose: 'crouch' }, { t: 0.3, pose: 'tuck', x: 17, y: 26 }, { t: 0.48, pose: 'flying', x: 39, y: 34, ease: 'back' }, { t: 0.62, pose: 'flying', x: 39, y: 22 }, { t: 0.8, pose: 'land', x: 22, ease: 'in' }, { t: 1, pose: 'idle' }],
  fire: [{ t: 0, pose: 'idle' }, { t: 0.32, pose: 'windupBack', x: -4 }, { t: 0.5, pose: 'cross', x: 20, ease: 'back' }, { t: 0.72, pose: 'cross', x: 18 }, { t: 1, pose: 'idle' }],
  combo: [
    { t: 0, pose: 'idle' },
    { t: 0.16, pose: 'windup', x: 17 },
    { t: 0.25, pose: 'jab', x: 17, ease: 'back' },
    { t: 0.32, pose: 'windup', x: 17 },
    { t: 0.4, pose: 'cross', x: 17, ease: 'back' },
    { t: 0.47, pose: 'chamber', x: 17 },
    { t: 0.55, pose: 'kick', x: 17, ease: 'back' },
    { t: 0.62, pose: 'windup', x: 17 },
    { t: 0.7, pose: 'jab', x: 17, ease: 'back' },
    { t: 0.78, pose: 'crouch', x: 17 },
    { t: 0.85, pose: 'uppercut', x: 17, ease: 'back' },
    { t: 1, pose: 'idle' },
  ],
  meteor: [
    { t: 0, pose: 'idle' },
    { t: 0.14, pose: 'crouch' },
    { t: 0.3, pose: 'tuck', x: 11, y: 50 },
    { t: 0.5, pose: 'slam', x: 22, y: 80 },
    { t: 0.66, pose: 'slam', x: 31, y: 50 },
    { t: 0.72, pose: 'stomp', x: 34, ease: 'in' },
    { t: 0.86, pose: 'stomp', x: 31 },
    { t: 1, pose: 'idle' },
  ],
};

const knockdown: Key[] = [
  { t: 0, pose: 'hitHeavy' },
  { t: 0.1, pose: 'fall1', ease: 'in' },
  { t: 0.2, pose: 'fall2', ease: 'in' },
  { t: 0.27, pose: 'lying', ease: 'back' },
  { t: 0.78, pose: 'lying' },
  { t: 0.86, pose: 'getup1' },
  { t: 0.94, pose: 'getup2' },
  { t: 1, pose: 'idle' },
];

const easeFns: Record<Ease, (t: number) => number> = {
  inout: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  in: (t) => t * t,
  // Overshoots a little and settles: follow-through.
  back: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
};

function sample(keys: Key[], t: number) {
  const tt = Math.max(0, Math.min(1, t));
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t < tt) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const raw = (tt - a.t) / Math.max(1e-6, b.t - a.t);
  const k = easeFns[b.ease ?? 'inout'](raw);
  const lerp = (x?: number, y?: number) => (x ?? 0) + ((y ?? 0) - (x ?? 0)) * k;
  return { spec: mixSpec(specs[a.pose], specs[b.pose], k), x: lerp(a.x, b.x), y: lerp(a.y, b.y), striking: strikePoses.has(b.pose) && raw > 0.3 };
}

const strikePoses = new Set<SpecName>(['jab', 'cross', 'kick', 'highkick', 'flying', 'uppercut', 'stomp']);
const glowFor: Partial<Record<MoveId, string>> = { fire: '#FF7A2E', combo: '#FFD54A', meteor: '#FF7A2E' };

export type Frame = { joints: Joints; x: number; y: number; rot: number; expression: Expression; glow?: string; trail?: Joints[]; sway: number };

/** The pose at a moment, before turning it into joints. */
function specAt(f: FighterState, now: number, result?: 'win' | 'lose'): { spec: PoseSpec; x: number; y: number; expression: Expression; striking?: boolean; glow?: string; timeline?: Key[]; t?: number } {
  if (result === 'win') {
    const bounce = Math.abs(Math.sin(now / 200));
    const spec = mixSpec(specs.win, specs.idle2, 0.15);
    return { spec: { ...spec, hip: [spec.hip[0], spec.hip[1] + bounce * 3] }, x: 0, y: bounce * 4, expression: 'win' };
  }
  if (now < f.downUntil) {
    const t = 1 - (f.downUntil - now) / DOWN_MS;
    const s = sample(knockdown, t);
    return { spec: s.spec, x: 0, y: 0, expression: t < 0.82 ? 'dazed' : 'hurt' };
  }
  if (f.action) {
    const m = moves[f.action.move];
    const t = (now - f.action.startedAt) / m.ms;
    const s = sample(timelines[m.id], t);
    return { spec: s.spec, x: s.x, y: s.y, expression: s.striking ? 'attack' : 'focus', striking: s.striking, glow: glowFor[m.id], timeline: timelines[m.id], t };
  }
  // Hit reactions: a jab flicks the head, a big hit makes them stagger.
  const heavy = f.lastHurtDamage >= 12;
  const hurtMs = heavy ? 620 : 300;
  const since = now - f.lastHurtAt;
  if (since < hurtMs) {
    const k = 1 - since / hurtMs;
    const strength = heavy ? 1 : Math.min(1, 0.4 + f.lastHurtDamage / 10);
    const target = heavy ? specs.hitHeavy : specs.hit;
    return { spec: mixSpec(specs.idle, target, easeFns.inout(k) * strength), x: 0, y: 0, expression: 'hurt' };
  }
  if (now < f.guardUntil) return { spec: specs.guard, x: 0, y: 0, expression: 'attack', glow: '#9FD3FF' };
  // Breathing, bouncing on the toes and shifting weight; feet stay planted.
  const breathe = (Math.sin(now / 380) + 1) / 2;
  const shift = Math.sin(now / 900) * 1.5;
  const spec = mixSpec(specs.idle, specs.idle2, breathe);
  return { spec: { ...spec, hip: [spec.hip[0] + shift, spec.hip[1]] }, x: 0, y: 0, expression: 'focus' };
}

/** Where every joint is right now, plus jump height, step and face. */
export function fighterFrame(f: FighterState, now: number, result?: 'win' | 'lose'): Frame {
  const cur = specAt(f, now, result);
  const joints = solve(cur.spec);
  // Hair swings opposite to how the head is moving.
  const before = solve(specAt(f, now - 40, result).spec);
  const sway = Math.max(-7, Math.min(7, -(joints.head[0] - before.head[0]) * 1.4));
  const trail =
    cur.striking && cur.timeline && cur.t !== undefined
      ? [solve(sample(cur.timeline, cur.t - 0.05).spec), solve(sample(cur.timeline, cur.t - 0.1).spec)]
      : undefined;
  return { joints, x: cur.x, y: cur.y, rot: 0, expression: cur.expression, glow: cur.glow, trail, sway };
}
