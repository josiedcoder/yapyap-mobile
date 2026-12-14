/**
 * Draw & Guess helpers, UI-free. In the online version the server keeps the
 * word: guessers only ever receive the mask, and guesses are checked here on
 * the server, so nobody can read the answer out of the app.
 *
 * Strokes are stored in 0–100 units so they look the same on every screen size
 * and are small enough to stream to the room as they're drawn.
 */
import { randomFrom } from '@/lib/games/rng';

export type Point = [x: number, y: number];
export type Stroke = { color: string; width: number; points: Point[] };

export const ROUND_MS = 45000;

/** Shows letters at fixed spots as the round goes on: none, then one, then two. */
export function maskWord(word: string, reveal: number) {
  const spots = [...word].map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0);
  const open = new Set([spots[Math.floor(spots.length / 2)], spots[0]].slice(0, reveal));
  return [...word].map((c, i) => (c === ' ' ? '  ' : open.has(i) ? c.toUpperCase() : '_')).join(' ');
}

function distance(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const tidy = (s: string) => s.trim().toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ');

/** "right", "close" (one letter off, so the guesser gets a nudge) or "wrong". */
export function checkGuess(guess: string, word: string): 'right' | 'close' | 'wrong' {
  const g = tidy(guess);
  const w = tidy(word);
  if (!g) return 'wrong';
  if (g === w || g === `${w}s`) return 'right';
  return w.length >= 4 && distance(g, w) === 1 ? 'close' : 'wrong';
}

/** Guessers score more the sooner they get it; the drawer scores for each person who does. */
export const guesserPoints = (ms: number) => 100 + Math.round(200 * Math.max(0, 1 - ms / ROUND_MS));
export const DRAWER_POINTS = 80;

export function wordChoices(words: string[], seed: number, n = 3) {
  const rand = randomFrom(seed);
  const pool = [...words];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

export function strokePath(points: Point[]) {
  if (!points.length) return '';
  const [x0, y0] = points[0];
  if (points.length === 1) return `M${x0} ${y0} l0.1 0`;
  return `M${x0} ${y0} ` + points.slice(1).map(([x, y]) => `L${x} ${y}`).join(' ');
}

/* ---------- a whole game, as pure functions ---------- */

export type ChatLine = { id: number; seat: number; text: string; tone: 'guess' | 'right' | 'close' | 'system' };
/** A computer player's planned guess. A server could run these for practice rooms too. */
export type BotPlan = { seat: number; at: number; text?: string; right?: boolean };

export type DrawGame = {
  phase: 'pick' | 'drawing' | 'reveal' | 'done';
  round: number;
  /** Seat that draws in each round. Seat 0 is you. */
  drawers: number[];
  word: string;
  choices: string[];
  /** Which prepared picture the computer draws this round. */
  picture: number;
  elapsed: number;
  guessed: number[];
  scores: number[];
  chat: ChatLine[];
  plans: BotPlan[];
  seed: number;
  nextLine: number;
};

export type DrawContent = { words: string[]; pictures: { word: string }[]; wrongGuesses: string[] };

const say = (g: DrawGame, seat: number, text: string, tone: ChatLine['tone']): DrawGame => ({
  ...g,
  chat: [...g.chat.slice(-5), { id: g.nextLine, seat, text, tone }],
  nextLine: g.nextLine + 1,
});

export function createDrawGame(players: number, drawers: number[], seed: number, content: DrawContent): DrawGame {
  const g: DrawGame = { phase: 'pick', round: 0, drawers, word: '', choices: [], picture: 0, elapsed: 0, guessed: [], scores: Array(players).fill(0), chat: [], plans: [], seed, nextLine: 1 };
  return startRound(g, 0, content);
}

export function startRound(g: DrawGame, round: number, content: DrawContent): DrawGame {
  const base: DrawGame = { ...g, round, word: '', elapsed: 0, guessed: [], chat: [], plans: [] };
  if (g.drawers[round] === 0) return { ...base, phase: 'pick', choices: wordChoices(content.words, g.seed + round) };
  const picture = (Math.floor(randomFrom(g.seed)() * content.pictures.length) + round) % content.pictures.length;
  return beginDrawing({ ...base, picture }, content.pictures[picture].word, content);
}

export function beginDrawing(g: DrawGame, word: string, content: DrawContent): DrawGame {
  const rand = randomFrom(g.seed * 31 + g.round);
  const plans: BotPlan[] = [];
  g.scores.forEach((_, seat) => {
    if (seat === 0 || seat === g.drawers[g.round]) return;
    for (let k = 0; k < 2; k++) plans.push({ seat, at: 5000 + rand() * 22000, text: content.wrongGuesses[Math.floor(rand() * content.wrongGuesses.length)] });
    // Computer guessers get it most of the time, somewhere in the middle of the round.
    if (rand() < 0.8) plans.push({ seat, at: 12000 + rand() * 22000, right: true });
  });
  return { ...g, phase: 'drawing', word, plans: plans.sort((a, b) => a.at - b.at) };
}

function award(g: DrawGame, seat: number): DrawGame {
  if (g.guessed.includes(seat)) return g;
  const drawer = g.drawers[g.round];
  return {
    ...g,
    guessed: [...g.guessed, seat],
    scores: g.scores.map((v, i) => (i === seat ? v + guesserPoints(g.elapsed) : i === drawer ? v + DRAWER_POINTS : v)),
  };
}

export function guess(g: DrawGame, seat: number, text: string): DrawGame {
  if (g.phase !== 'drawing' || seat === g.drawers[g.round] || g.guessed.includes(seat) || !text.trim()) return g;
  const result = checkGuess(text, g.word);
  if (result === 'right') return say(award(g, seat), seat, 'guessed it!', 'right');
  if (result === 'close') return say(g, seat, `“${text.trim()}” is so close!`, 'close');
  return say(g, seat, text.trim(), 'guess');
}

/**
 * Move the round clock on. `strokes` is how much is on the canvas, so the
 * computer only "gets" your drawing once you've actually drawn something.
 */
export function tickDrawGame(g: DrawGame, elapsed: number, strokes: number): DrawGame {
  if (g.phase !== 'drawing') return g;
  let next: DrawGame = { ...g, elapsed };
  const youDraw = g.drawers[g.round] === 0;
  const due = next.plans.filter((p) => p.at <= elapsed);
  next = { ...next, plans: next.plans.filter((p) => p.at > elapsed) };
  for (const p of due) {
    if (next.guessed.includes(p.seat)) continue;
    if (p.right && youDraw && strokes < 2) {
      next = { ...next, plans: [...next.plans, { ...p, at: elapsed + 4000 }] };
      continue;
    }
    if (p.right) next = say(award(next, p.seat), p.seat, 'guessed it!', 'right');
    else if (!youDraw || strokes) next = say(next, p.seat, p.text ?? '', 'guess');
  }
  const guessers = g.scores.map((_, i) => i).filter((i) => i !== g.drawers[g.round]);
  if (elapsed >= ROUND_MS || guessers.every((s) => next.guessed.includes(s))) {
    next = say({ ...next, phase: 'reveal' }, -1, `The word was ${g.word.toUpperCase()}`, 'system');
  }
  return next;
}

export function afterReveal(g: DrawGame, content: DrawContent): DrawGame {
  if (g.phase !== 'reveal') return g;
  return g.round + 1 >= g.drawers.length ? { ...g, phase: 'done' } : startRound(g, g.round + 1, content);
}
