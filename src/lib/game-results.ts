import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { api } from './api';
import { goodMoment } from './store-review';
import { useSession } from './session';

export type RankedGame = 'ludo' | 'whot' | 'snakes' | 'draw' | 'truth-dare' | 'chess' | 'checkers' | 'penalty' | 'basketball' | 'bowling' | 'golf' | 'pool';
export type GameResult = 'win' | 'loss' | 'draw';

/** Which result a finished game is for you (seat 0), or null while it's still going. */
export function resultFor(winner: number | 'draw' | undefined | null): GameResult | null {
  if (winner === undefined || winner === null) return null;
  return winner === 'draw' ? 'draw' : winner === 0 ? 'win' : 'loss';
}

/**
 * Sends each finished game to the gaming rankings, once. `result` stays null while a game is
 * on; when it turns into win, loss or draw it's reported, and a new game (null again) arms it.
 */
export function useReportResult(game: RankedGame, result: GameResult | null) {
  const { signedIn } = useSession();
  const qc = useQueryClient();
  const sent = useRef(false);
  useEffect(() => {
    if (!result) {
      sent.current = false;
      return;
    }
    if (sent.current || !signedIn) return;
    sent.current = true;
    if (result === 'win') void goodMoment(2);
    void api('/games/results', { method: 'POST', body: { game, result } })
      .then(() => qc.invalidateQueries({ queryKey: ['rankings'] }))
      .catch(() => {});
  }, [game, result, signedIn, qc]);
}
