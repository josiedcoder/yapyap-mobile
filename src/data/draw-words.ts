/** Words you can be asked to draw. */
export const drawWords = ['pizza', 'guitar', 'football', 'phone', 'boat', 'banana', 'bicycle', 'cake', 'rainbow', 'shoe', 'moon', 'flower', 'glasses', 'chair', 'kite', 'cup'];

/** Wrong guesses the computer players throw out while someone draws. */
export const wrongGuesses = ['ball', 'circle', 'egg', 'box', 'cloud', 'hat', 'lamp', 'bag', 'ring', 'door', 'clock', 'bowl', 'leaf', 'bird', 'road', 'bottle'];

/**
 * Pictures the computer "draws" when it's its turn, as SVG paths in a
 * 100 × 100 box, one stroke at a time.
 */
export const cpuDrawings: { word: string; strokes: { d: string; color?: string }[] }[] = [
  {
    word: 'sun',
    strokes: [
      { d: 'M35 50 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0', color: '#E8A317' },
      { d: 'M50 12 L50 25 M50 75 L50 88 M12 50 L25 50 M75 50 L88 50', color: '#E8A317' },
      { d: 'M23 23 L32 32 M68 68 L77 77 M77 23 L68 32 M32 68 L23 77', color: '#E8A317' },
    ],
  },
  {
    word: 'house',
    strokes: [{ d: 'M25 50 L25 85 L75 85 L75 50' }, { d: 'M18 53 L50 22 L82 53', color: '#D9483B' }, { d: 'M44 85 L44 66 L56 66 L56 85' }, { d: 'M31 58 h10 v10 h-10 z M59 58 h10 v10 h-10 z', color: '#2F7FE0' }],
  },
  {
    word: 'fish',
    strokes: [{ d: 'M20 50 C35 30 60 30 72 50 C60 70 35 70 20 50 Z', color: '#2F7FE0' }, { d: 'M72 50 L88 37 L88 63 Z', color: '#2F7FE0' }, { d: 'M45 37 C48 30 55 30 58 36' }, { d: 'M32 47 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0' }],
  },
  {
    word: 'tree',
    strokes: [{ d: 'M45 88 L45 62 M55 88 L55 62', color: '#8A5A2B' }, { d: 'M50 18 C30 18 22 35 30 45 C18 52 28 68 42 62 C48 70 62 68 64 62 C78 66 84 50 72 44 C80 30 66 16 50 18 Z', color: '#2FA35B' }, { d: 'M20 88 L80 88' }],
  },
  {
    word: 'umbrella',
    strokes: [{ d: 'M15 50 C15 24 85 24 85 50', color: '#D9483B' }, { d: 'M15 50 Q23 42 32 50 Q41 42 50 50 Q59 42 68 50 Q76 42 85 50', color: '#D9483B' }, { d: 'M50 50 L50 80 C50 88 40 88 40 80' }],
  },
  {
    word: 'car',
    strokes: [{ d: 'M12 66 L12 54 L28 52 L38 38 L66 38 L76 52 L88 55 L88 66 Z', color: '#D9483B' }, { d: 'M40 42 L36 52 L50 52 L50 42 Z M54 42 L54 52 L70 52 L64 42 Z', color: '#2F7FE0' }, { d: 'M24 66 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M62 66 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0' }],
  },
];
