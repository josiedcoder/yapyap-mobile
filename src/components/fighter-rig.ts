/**
 * The fighter's skeleton. A pose says where the hips, hands and feet should be
 * and how far the body leans; elbows and knees are then solved with two-bone
 * IK from fixed bone lengths. So limbs never stretch, and a planted foot stays
 * exactly where it is while the body moves over it.
 *
 * Units: facing right, feet on the floor at y = 126, the fighter's spot at x = 50.
 */
import type { Joints, P } from '@/components/fighter';

export const BONES = { upperArm: 17, foreArm: 16, thigh: 24, shin: 24, torso: 34, neck: 5, headR: 9 };
export const FLOOR = 126;

/** hip: pelvis position. lean: torso tilt in degrees (+ forward). head: extra head tilt. Hands and feet are targets. */
export type PoseSpec = { hip: P; lean: number; head: number; fHand: P; bHand: P; fFoot: P; bFoot: P };

const S = (hip: P, lean: number, head: number, fHand: P, bHand: P, fFoot: P, bFoot: P): PoseSpec => ({ hip, lean, head, fHand, bHand, fFoot, bFoot });

export const specs = {
  idle: S([50, 81], 6, 0, [68, 44], [58, 48], [64, FLOOR], [34, FLOOR]),
  idle2: S([49.5, 83], 7, 2, [68, 47], [58, 51], [64, FLOOR], [34, FLOOR]),
  windup: S([46, 83], 0, -2, [60, 46], [54, 50], [64, FLOOR], [34, FLOOR]),
  windupBack: S([44, 82], -4, 0, [64, 46], [44, 44], [64, FLOOR], [32, FLOOR]),
  jab: S([57, 81], 14, 4, [106, 44], [64, 50], [70, FLOOR], [37, FLOOR]),
  cross: S([59, 81], 20, 4, [66, 52], [108, 44], [70, FLOOR], [44, FLOOR]),
  uppercut: S([56, 87], 2, -10, [82, 34], [62, 54], [68, FLOOR], [38, FLOOR]),
  chamber: S([48, 80], -10, 0, [62, 46], [44, 56], [66, 100], [42, FLOOR]),
  kick: S([50, 79], -22, 6, [60, 50], [36, 62], [108, 72], [44, FLOOR]),
  highkick: S([50, 80], -30, 10, [40, 58], [62, 64], [100, 48], [46, FLOOR]),
  crouch: S([48, 97], 18, 0, [64, 64], [56, 68], [62, FLOOR], [32, FLOOR]),
  tuck: S([50, 80], 10, 0, [64, 54], [54, 60], [62, 100], [46, 104]),
  flying: S([52, 78], -18, 6, [64, 46], [34, 52], [110, 74], [50, 102]),
  land: S([50, 95], 20, 0, [66, 66], [40, 72], [66, FLOOR], [32, FLOOR]),
  slam: S([50, 80], -6, -6, [58, 6], [48, 8], [60, 116], [40, 118]),
  stomp: S([58, 99], 36, 10, [98, 100], [90, 106], [72, FLOOR], [36, FLOOR]),
  guard: S([47, 85], 10, 8, [62, 30], [58, 34], [62, FLOOR], [32, FLOOR]),
  hit: S([46, 82], -10, -20, [60, 54], [50, 58], [64, FLOOR], [33, FLOOR]),
  hitHeavy: S([38, 87], -26, -26, [56, 64], [22, 56], [58, FLOOR], [22, FLOOR]),
  fall1: S([40, 99], -32, -28, [56, 72], [24, 64], [62, FLOOR], [30, FLOOR]),
  fall2: S([28, 118], -62, -18, [46, 98], [8, 110], [64, 122], [50, FLOOR]),
  lying: S([24, 120], -88, -8, [10, 114], [0, 125], [66, 119], [58, FLOOR]),
  getup1: S([30, 116], -22, 0, [40, 124], [18, 124], [60, 121], [48, FLOOR]),
  getup2: S([44, 104], 12, 0, [60, 72], [50, 78], [62, FLOOR], [36, 124]),
  win: S([50, 80], 0, -10, [62, 6], [36, 8], [62, FLOOR], [38, FLOOR]),
} satisfies Record<string, PoseSpec>;

export type SpecName = keyof typeof specs;

const rad = (d: number) => (d * Math.PI) / 180;

/** Two-bone IK: from root toward target with fixed lengths; bend picks which side the middle joint goes. */
function ik(root: P, target: P, l1: number, l2: number, bend: 1 | -1): [P, P] {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const reach = l1 + l2 - 0.01;
  const dist = Math.min(reach, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const cos = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const a = base + bend * Math.acos(cos);
  const mid: P = [root[0] + Math.cos(a) * l1, root[1] + Math.sin(a) * l1];
  const end: P = [root[0] + Math.cos(base) * dist, root[1] + Math.sin(base) * dist];
  return [mid, end];
}

export function mixSpec(a: PoseSpec, b: PoseSpec, k: number): PoseSpec {
  const m = (x: P, y: P): P => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k];
  return {
    hip: m(a.hip, b.hip),
    lean: a.lean + (b.lean - a.lean) * k,
    head: a.head + (b.head - a.head) * k,
    fHand: m(a.fHand, b.fHand),
    bHand: m(a.bHand, b.bHand),
    fFoot: m(a.fFoot, b.fFoot),
    bFoot: m(a.bFoot, b.bFoot),
  };
}

/** Solve a pose into joint positions for drawing. */
export function solve(p: PoseSpec): Joints {
  const L = rad(p.lean);
  const shoulder: P = [p.hip[0] + Math.sin(L) * BONES.torso, p.hip[1] - Math.cos(L) * BONES.torso];
  const H = rad(p.lean + p.head);
  const headDist = BONES.neck + BONES.headR;
  const head: P = [shoulder[0] + Math.sin(H) * headDist, shoulder[1] - Math.cos(H) * headDist];
  // The far shoulder and hip sit a touch behind, for depth.
  const bShoulder: P = [shoulder[0] - 3, shoulder[1] + 1];
  const bHip: P = [p.hip[0] - 2, p.hip[1]];
  const fHip: P = [p.hip[0] + 2, p.hip[1]];
  // Elbows bend down and back; knees bend forward.
  const [fElbow, fHand] = ik(shoulder, p.fHand, BONES.upperArm, BONES.foreArm, p.fHand[0] > shoulder[0] ? 1 : -1);
  const [bElbow, bHand] = ik(bShoulder, p.bHand, BONES.upperArm, BONES.foreArm, p.bHand[0] > bShoulder[0] ? 1 : -1);
  const [fKnee, fFoot] = ik(fHip, p.fFoot, BONES.thigh, BONES.shin, -1);
  const [bKnee, bFoot] = ik(bHip, p.bFoot, BONES.thigh, BONES.shin, -1);
  return { head, shoulder, hip: p.hip, fElbow, fHand, bElbow, bHand, fKnee, fFoot, bKnee, bFoot, tilt: p.lean + p.head };
}
