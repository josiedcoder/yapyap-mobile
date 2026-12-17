/**
 * Quiz rules for Trivia Clash (and any other quiz game). Everyone answers the
 * same question against the clock; right answers score 500 plus up to 500
 * more for speed. Times are milliseconds since the question opened, so the
 * server can stamp answers itself when this goes online.
 */
import { nextRandom, randomFrom } from '@/lib/games/rng';

export type QuizQuestion = {
  id: string;
  prompt: string;
  /** First option is the right one in the bank; the game shuffles them. */
  options: string[];
  /** Extra lines for the screen: an emoji clue, a year, a hint. */
  clue?: string;
  meta?: string;
  hint?: string;
};

export type DealtQuestion = QuizQuestion & { answer: number };
export type QuizAnswer = { choice: number; ms: number };
export type BotSkill = 'Easy' | 'Medium' | 'Hard';

export type QuizState = {
  questions: DealtQuestion[];
  index: number;
  limitMs: number;
  answers: (QuizAnswer | null)[];
  /** Points each player got on the last revealed question. */
  gained: number[];
  scores: number[];
  revealed: boolean;
  done: boolean;
  seed: number;
};

export function createQuiz(bank: QuizQuestion[], count: number, players: number, limitMs: number, seed: number): QuizState {
  const rand = randomFrom(seed);
  const pool = [...bank];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const questions = pool.slice(0, count).map((q) => {
    const order = q.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(0) };
  });
  return { questions, index: 0, limitMs, answers: Array(players).fill(null), gained: Array(players).fill(0), scores: Array(players).fill(0), revealed: false, done: false, seed };
}

export const current = (s: QuizState) => s.questions[s.index];

export const pointsFor = (ms: number, limitMs: number) => 500 + Math.round(500 * Math.max(0, 1 - ms / limitMs));

export function answerQuiz(s: QuizState, seat: number, choice: number, ms: number): QuizState {
  if (s.revealed || s.done || s.answers[seat] || ms > s.limitMs) return s;
  return { ...s, answers: s.answers.map((a, i) => (i === seat ? { choice, ms } : a)) };
}

export function revealQuiz(s: QuizState): QuizState {
  if (s.revealed) return s;
  const q = current(s);
  const gained = s.answers.map((a) => (a && a.choice === q.answer ? pointsFor(a.ms, s.limitMs) : 0));
  return { ...s, revealed: true, gained, scores: s.scores.map((v, i) => v + gained[i]) };
}

export function nextQuestion(s: QuizState): QuizState {
  if (!s.revealed) return s;
  const index = s.index + 1;
  if (index >= s.questions.length) return { ...s, done: true };
  return { ...s, index, revealed: false, answers: s.answers.map(() => null), gained: s.gained.map(() => 0) };
}

const accuracy: Record<BotSkill, number> = { Easy: 0.45, Medium: 0.65, Hard: 0.85 };

/** What a computer player will answer this question, and when. Same seed, same answer. */
export function quizBot(s: QuizState, seat: number, skill: BotSkill): QuizAnswer {
  const [r1, s1] = nextRandom(s.seed ^ (s.index * 7919 + seat * 104729));
  const [r2, s2] = nextRandom(s1);
  const [r3] = nextRandom(s2);
  const q = current(s);
  const right = r1 < accuracy[skill];
  const wrong = (q.answer + 1 + Math.floor(r3 * (q.options.length - 1))) % q.options.length;
  const fast = skill === 'Hard' ? 0.2 : skill === 'Medium' ? 0.3 : 0.4;
  return { choice: right ? q.answer : wrong, ms: Math.round(s.limitMs * (fast + r2 * 0.5)) };
}
