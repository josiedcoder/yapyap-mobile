import { Basketball } from '@/app/play/basketball';
import { Bowling } from '@/app/play/bowling';
import { CheckersGame } from '@/app/play/checkers';
import { ChessGame } from '@/app/play/chess';
import { Golf } from '@/app/play/golf';
import { Pool } from '@/app/play/pool';
import { Shootout } from '@/app/play/penalty';
import { SnakesAndLadders } from '@/app/play/snakes';
import { Ludo } from '@/app/play/ludo';
import { WhotTable } from '@/app/play/whot';
import { ptsLabel, total, type BasketballState } from '@/lib/games/basketball';
import { scoreNow, type BowlingState } from '@/lib/games/bowling';
import { totalStrokes, type GolfState } from '@/lib/games/golf';
import { groupOf, left, type PoolState } from '@/lib/games/pool';
import { HOME, type LudoState } from '@/lib/games/ludo';
import { count as checkersCount, type CheckersState } from '@/lib/games/checkers';
import { chessOf, type ChessMatchState } from '@/lib/games/chess-match';
import type { PenaltyState } from '@/lib/games/penalty';
import type { SnakesState } from '@/lib/games/snakes';
import type { WhotState } from '@/lib/games/whot';
import type { MatchGame, OnlineTable } from '@/lib/match';

/**
 * Every game that can be played online, in one place: its table, and the one-line status
 * the live's player tiles show under each player.
 */
export function MatchTable({ game, online }: { game: MatchGame; online: OnlineTable<unknown> }) {
  switch (game) {
    case 'ludo':
      return <Ludo online={online as OnlineTable<LudoState>} />;
    case 'whot':
      return <WhotTable online={online as OnlineTable<WhotState>} />;
    case 'basketball':
      return <Basketball online={online as OnlineTable<BasketballState>} />;
    case 'bowling':
      return <Bowling online={online as OnlineTable<BowlingState>} />;
    case 'golf':
      return <Golf online={online as OnlineTable<GolfState>} />;
    case 'pool':
      return <Pool online={online as OnlineTable<PoolState>} />;
    case 'snakes':
      return <SnakesAndLadders online={online as OnlineTable<SnakesState>} />;
    case 'chess':
      return <ChessGame online={online as OnlineTable<ChessMatchState>} />;
    case 'checkers':
      return <CheckersGame online={online as OnlineTable<CheckersState>} />;
    case 'penalty':
      return <Shootout online={online as OnlineTable<PenaltyState>} />;
  }
}

/** How a seat is doing, for the tiles over a game in a live. */
export function seatLine(game: MatchGame, state: unknown, seat: number): string | null {
  if (!state) return null;
  switch (game) {
    case 'ludo':
      return `${(state as LudoState).tokens[seat]!.filter((t) => t === HOME).length}/4 home`;
    case 'whot': {
      const n = (state as WhotState).hands[seat]!.length;
      return n === 1 ? 'Last card!' : `${n} cards`;
    }
    case 'basketball':
      return ptsLabel(total((state as BasketballState).shots[seat] ?? []));
    case 'bowling':
      return ptsLabel(scoreNow((state as BowlingState).rolls[seat] ?? []));
    case 'golf': {
      const n = totalStrokes((state as GolfState).strokes[seat] ?? []);
      return `${n} ${n === 1 ? 'stroke' : 'strokes'}`;
    }
    case 'pool': {
      const s = state as PoolState;
      const g = groupOf(s, seat);
      return g ? `${left(s, g)} ${g} left` : 'Open table';
    }
    case 'snakes': {
      const at = (state as SnakesState).positions[seat] ?? 0;
      return at ? `Square ${at}` : 'Not started';
    }
    case 'chess': {
      const s = state as ChessMatchState;
      // Seat 0 is whoever's view this is: their colour is `mine`.
      const white = (seat === 0) === ((s.mine ?? 'w') === 'w');
      const c = chessOf(s);
      return c.turn() === (white ? 'w' : 'b') && c.inCheck() ? 'In check!' : white ? 'White' : 'Black';
    }
    case 'checkers': {
      const n = checkersCount((state as CheckersState).board, seat === 0 ? 0 : 1);
      return `${n.men + n.kings} left${n.kings ? ` · ${n.kings} king${n.kings > 1 ? 's' : ''}` : ''}`;
    }
    case 'penalty': {
      const k = (state as PenaltyState).kicks[seat] ?? [];
      return `${k.filter(Boolean).length} of ${k.length} scored`;
    }
  }
}

/** Board games fill the space they're given; the others leave room for the live's chat. */
export const fillsLive = (game: MatchGame) => game !== 'whot';
