import { createContext, useContext, useEffect, useState } from 'react';
import { Share } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api, API_URL } from '@/lib/api';
import { useSocketEvent } from '@/lib/realtime';
import type { Person } from '@/lib/types';

/** Online games: the server deals, rolls and checks every move; this is your view of the table. */
export const MATCH_GAMES = ['ludo', 'whot', 'snakes', 'chess', 'checkers', 'pool', 'penalty', 'basketball', 'bowling', 'golf'] as const;
export type MatchGame = (typeof MATCH_GAMES)[number];
export const MATCH_NAMES: Record<MatchGame, string> = {
  ludo: 'Ludo',
  whot: 'Whot',
  snakes: 'Snakes & Ladders',
  chess: 'Chess',
  checkers: 'Checkers',
  pool: 'Pool',
  penalty: 'Penalty Shootout',
  basketball: 'Basketball Shootout',
  bowling: 'Bowling',
  golf: 'Mini Golf',
};
export const MAX_OPPONENTS = 3;
/** Opponents you can ask into one match of this game: the one-on-one games take one. */
export const maxOpponents = (game: MatchGame) => (game === 'pool' || game === 'chess' || game === 'checkers' || game === 'penalty' ? 1 : MAX_OPPONENTS);
export const isMatchGame = (id: string | undefined): id is MatchGame => !!id && (MATCH_GAMES as readonly string[]).includes(id);

export type MatchPlayer = { person: Person; status: 'invited' | 'joined' | 'declined' | 'left' | 'requested'; seat: number | null; bot: boolean; host: boolean };

export type Match<S = unknown> = {
  id: string;
  game: MatchGame;
  status: 'waiting' | 'playing' | 'done' | 'cancelled';
  version: number;
  isHost: boolean;
  me: MatchPlayer['status'] | null;
  /** Seated players in turn order, you first (seat 0). Before it starts: the host, then whoever was asked. */
  players: MatchPlayer[];
  /** When the computer plays the current turn if nobody does. */
  deadline: string | null;
  /** Turned so you are seat 0; other hands and the dice seed are hidden. */
  state: S | null;
  winner: Person | null;
  /** A quick match still looking for a second player. */
  open?: boolean;
  /** Watching a game in a live: seat 0 is the host and every hand is face down. */
  watching?: boolean;
  liveId?: string | null;
  /** The host against the computer in their live: practice (not ranked), and anyone can ask to play. */
  solo?: boolean;
  /** People asking to play the host instead (only the host gets these). */
  requests?: Person[];
  createdAt: string;
  /** A rematch someone asked for once this game ended: who's in, and whether you are. */
  rematch?: { id: string; status: Match['status']; ready: Person[]; meIn: boolean } | null;
};

export type MatchSummary = Pick<Match, 'id' | 'game' | 'status' | 'isHost' | 'me' | 'players' | 'winner' | 'createdAt' | 'open'> & { myTurn: boolean };
export type MatchAction = { type: 'roll' } | { type: 'move'; token: number } | { type: 'play'; cardId: string; request?: string } | { type: 'market' } | { type: 'shoot'; vx: number; vy: number } | { type: 'bowl'; x: number; vx: number; vy: number; spin: number } | { type: 'putt'; vx: number; vy: number } | { type: 'cue'; vx: number; vy: number; x?: number; y?: number }
  | { type: 'jump'; path: number[] }
  | { type: 'chess'; from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }
  | { type: 'kick'; u: number; v: number; p: number }
  | { type: 'dive'; u?: number; v?: number };

/** The more recent of two copies of a match (a new match from a rematch always wins). */
function newer<S>(m: Match<S>, cur: Match<S> | undefined) {
  return cur && cur.id === m.id && cur.version > m.version ? cur : m;
}

/** A match, kept current: the server pings when it changes, with a slow poll in case a ping is missed. */
export function useMatch<S>(id: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['match', id],
    enabled: !!id,
    // A reload that started before your move landed can come back after it: never let an older
    // table replace a newer one, or the dice and tokens jump back and your next tap is refused.
    queryFn: async () => newer(await api<Match<S>>(`/games/matches/${id}`), qc.getQueryData<Match<S>>(['match', id])),
    refetchInterval: (q) => (q.state.data?.status === 'playing' || q.state.data?.status === 'waiting' ? 5_000 : false),
  });
  useSocketEvent<{ id: string; version: number }>('match', (m) => {
    if (m.id !== id) return;
    if ((query.data?.version ?? -1) < m.version) void query.refetch();
  });
  const set = (m: Match<S>) => qc.setQueryData<Match<S>>(['match', id], (cur) => newer(m, cur));
  const post = async (path: string, body?: unknown) => {
    const m = await api<Match<S>>(`/games/matches/${id}${path}`, { method: 'POST', body });
    set(m);
    void qc.invalidateQueries({ queryKey: ['game-requests'] });
    return m;
  };
  return {
    ...query,
    match: query.data,
    /** Sends your move. Refused moves (stale screen, not your turn) just reload the table. */
    move: async (action: MatchAction) => {
      const m = query.data;
      if (!m) return;
      try {
        await post('/move', { version: m.version, action });
      } catch (e) {
        void query.refetch();
        throw e;
      }
    },
    accept: () => post('/accept'),
    /** Takes a seat from an invite link. */
    join: () => post('/join'),
    start: () => post('/start'),
    leave: () => post('/leave'),
    /** Ask a host playing the computer to play you instead. */
    ask: () => post('/ask'),
    /** The host's answer to someone asking to play. Yes ends the computer game and starts a real one. */
    answer: async (userId: string, yes: boolean) => {
      await api(`/games/matches/${id}/requests/${userId}/${yes ? 'accept' : 'decline'}`, { method: 'POST' });
      void query.refetch();
    },
    decline: () => api(`/games/matches/${id}/decline`, { method: 'POST' }).then(() => qc.invalidateQueries({ queryKey: ['game-requests'] })),
  };
}

export function useGameRequests(enabled = true) {
  const qc = useQueryClient();
  useSocketEvent('match', () => void qc.invalidateQueries({ queryKey: ['game-requests'] }));
  return useQuery({
    queryKey: ['game-requests'],
    enabled,
    queryFn: () => api<{ incoming: MatchSummary[]; mine: MatchSummary[]; recent: MatchSummary[] }>('/games/requests'),
    refetchInterval: 30_000,
  });
}

/** Asks people to play; with nobody, opens a match to share as a link. */
export async function createMatch(game: MatchGame, people: string[], liveId?: string, computers?: number) {
  return api<Match>('/games/matches', { method: 'POST', body: { game, people, liveId, computers } });
}

export type LiveTable = { matchId: string; game: MatchGame; liveId: string; title: string | null; viewers: number; host: Person };

/** Hosts playing the computer in their live right now, who'd take a real player. */
export function useLiveTables(game: MatchGame | undefined, enabled = true) {
  return useQuery({
    queryKey: ['live-tables', game],
    enabled,
    queryFn: () => api<{ games: LiveTable[] }>(`/games/live${game ? `?game=${game}` : ''}`).then((r) => r.games),
    refetchInterval: 15_000,
  });
}

/** Asks a host playing the computer to play you. */
export async function askToPlay(matchId: string) {
  return api<Match>(`/games/matches/${matchId}/ask`, { method: 'POST' });
}

/** Play anyone: pairs you with someone looking for this game, or puts you first in line. */
export async function quickMatch(game: MatchGame) {
  return api<Match>('/games/quick', { method: 'POST', body: { game } });
}

/** The https link that opens a match in YapLive (chat apps make it tappable). */
export const matchLink = (id: string) => `${API_URL}/m/${id}`;

/** Opens the share sheet with a match's invite link. */
export async function shareMatch(id: string, game: MatchGame) {
  const url = matchLink(id);
  try {
    await Share.share({ message: `Play ${MATCH_NAMES[game]} with me on YapLive: ${url}`, url });
  } catch {
    // Closed or not available (some browsers): nothing to do.
  }
}

/** What a game screen needs to play an online match instead of the computer. */
export type OnlineTable<S> = {
  state: S;
  /** Seats in turn order, you first; `bot` when the computer is playing for someone who left. */
  seats: { person: Person; bot: boolean }[];
  deadline: string | null;
  send: (action: MatchAction) => Promise<void>;
  onLeave: () => void;
  /** Ask the same people for another game. */
  rematch: () => void;
  /** Inside a live: just the table, this wide, with no top bar, players or result sheet (the live shows those). */
  embedded?: { width: number; height: number };
  /** Watching, not playing: nothing to tap, and nobody is "you". */
  watching?: boolean;
};

/** Seconds until the computer plays this turn; null without a deadline. */
export function useSecondsLeft(deadline: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000));
}

/** Play the same people again: asks for a rematch, or says yes to the one they asked for. */
export async function askRematch(matchId: string) {
  return api<Match>(`/games/matches/${matchId}/rematch`, { method: 'POST' });
}

/** Who asked for a rematch of the game that just ended, for the result sheet to say so. */
export const RematchContext = createContext<Person | null>(null);
export const useRematchAsker = () => useContext(RematchContext);
