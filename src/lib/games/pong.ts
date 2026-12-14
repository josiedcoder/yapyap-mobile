/**
 * Table tennis seen from above, as a pure step function. Coordinates are
 * table units: x from 0 to 1 (left to right), y from 0 (computer's end) to
 * LENGTH (your end). A real-time online version would run this same step on
 * the server at a fixed tick and send positions to both phones.
 */
import { nextRandom } from '@/lib/games/rng';

export const LENGTH = 1.6;
export const PADDLE_W = 0.26;
export const PADDLE_Y = { cpu: 0.07, you: LENGTH - 0.07 };
export const BALL_R = 0.022;
export const WIN_AT = 7;

export type PongLevel = 'Easy' | 'Medium' | 'Hard';
const cpuSpeed: Record<PongLevel, number> = { Easy: 0.55, Medium: 0.85, Hard: 1.25 };
/** How far off the computer may misjudge each return; past ~0.15 it misses. */
const cpuError: Record<PongLevel, number> = { Easy: 0.3, Medium: 0.22, Hard: 0.17 };

export type PongState = {
  ball: { x: number; y: number; vx: number; vy: number };
  you: number;
  cpu: number;
  score: [you: number, cpu: number];
  /** Seconds left before the next serve. */
  serveIn: number;
  /** Who receives the next serve: 0 you, 1 computer. */
  serveTo: 0 | 1;
  rally: number;
  level: PongLevel;
  seed: number;
  /** Where the computer thinks the ball will be, relative to where it is. */
  aimError: number;
  winner?: 0 | 1;
  /** Last thing that happened, for haptics and sound. */
  hit?: 'you' | 'cpu' | 'wall' | 'point-you' | 'point-cpu';
};

export function createPong(level: PongLevel, seed: number): PongState {
  return { ball: { x: 0.5, y: LENGTH / 2, vx: 0, vy: 0 }, you: 0.5, cpu: 0.5, score: [0, 0], serveIn: 1, serveTo: 0, rally: 0, level, seed, aimError: 0 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Advance by dt seconds. `youX` is where your finger wants the paddle. */
export function stepPong(s: PongState, dt: number, youX: number): PongState {
  if (s.winner !== undefined) return s;
  const you = clamp(youX, PADDLE_W / 2, 1 - PADDLE_W / 2);

  // The computer chases the ball when it's coming its way, otherwise drifts to the middle.
  const aim = s.ball.vy < 0 ? s.ball.x + s.aimError : 0.5;
  const maxMove = cpuSpeed[s.level] * dt;
  const cpu = clamp(s.cpu + clamp(aim - s.cpu, -maxMove, maxMove), PADDLE_W / 2, 1 - PADDLE_W / 2);

  if (s.serveIn > 0) {
    const serveIn = s.serveIn - dt;
    if (serveIn > 0) return { ...s, you, cpu, serveIn, hit: undefined };
    const dir = s.serveTo === 0 ? 1 : -1;
    const [r, s1] = nextRandom(s.seed);
    const [r2, seed] = nextRandom(s1);
    const angle = (r - 0.5) * 0.5;
    return { ...s, seed, aimError: (r2 * 2 - 1) * cpuError[s.level], you, cpu, serveIn: 0, rally: 0, hit: undefined, ball: { x: 0.5, y: LENGTH / 2, vx: Math.sin(angle) * 0.6, vy: dir * 0.75 } };
  }

  let { x, y, vx, vy } = s.ball;
  x += vx * dt;
  y += vy * dt;
  let hit: PongState['hit'];
  let rally = s.rally;
  let { seed, aimError } = s;

  if (x < BALL_R || x > 1 - BALL_R) {
    x = clamp(x, BALL_R, 1 - BALL_R);
    vx = -vx;
    hit = 'wall';
  }

  const bounce = (paddleX: number, towards: 1 | -1) => {
    const offset = clamp((x - paddleX) / (PADDLE_W / 2), -1, 1);
    const speed = Math.min(2.4, Math.hypot(vx, vy) * 1.06);
    const angle = offset * 1.0;
    vx = Math.sin(angle) * speed;
    vy = Math.cos(angle) * speed * towards;
    rally++;
  };

  if (vy > 0 && y + BALL_R >= PADDLE_Y.you && y - BALL_R <= PADDLE_Y.you + 0.02 && Math.abs(x - you) <= PADDLE_W / 2 + BALL_R) {
    y = PADDLE_Y.you - BALL_R;
    bounce(you, -1);
    hit = 'you';
    const [r, n] = nextRandom(seed);
    seed = n;
    aimError = (r * 2 - 1) * cpuError[s.level];
  } else if (vy < 0 && y - BALL_R <= PADDLE_Y.cpu && y + BALL_R >= PADDLE_Y.cpu - 0.02 && Math.abs(x - cpu) <= PADDLE_W / 2 + BALL_R) {
    y = PADDLE_Y.cpu + BALL_R;
    bounce(cpu, 1);
    hit = 'cpu';
  }

  if (y < -0.05 || y > LENGTH + 0.05) {
    const youScored = y < 0;
    const score: [number, number] = youScored ? [s.score[0] + 1, s.score[1]] : [s.score[0], s.score[1] + 1];
    const winner = score[0] >= WIN_AT ? 0 : score[1] >= WIN_AT ? 1 : undefined;
    return {
      ...s,
      you,
      cpu,
      score,
      winner,
      serveIn: 1,
      serveTo: youScored ? 1 : 0,
      hit: youScored ? 'point-you' : 'point-cpu',
      ball: { x: 0.5, y: LENGTH / 2, vx: 0, vy: 0 },
    };
  }

  return { ...s, seed, aimError, you, cpu, rally, hit, ball: { x, y, vx, vy } };
}
