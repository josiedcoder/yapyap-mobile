import type { Person } from '@/data/sample';

/**
 * Computer players for practice games. They have no photo on purpose, so
 * nobody mistakes a bot for a real person, and every seat shows a CPU tag.
 */
export const bots: Person[] = [
  { id: 'bot-ada', name: 'Ada', initial: 'A' },
  { id: 'bot-tayo', name: 'Tayo', initial: 'T' },
  { id: 'bot-kwesi', name: 'Kwesi', initial: 'K' },
];

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export const difficulties: Difficulty[] = ['Easy', 'Medium', 'Hard'];
