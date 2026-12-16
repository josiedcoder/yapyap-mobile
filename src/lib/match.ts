import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { useSocketEvent } from '@/lib/realtime';
import type { Person } from '@/lib/types';

/** Online games: the server deals, rolls and checks every move; this is your view of the table. */
export const MATCH_GAMES = ['ludo', 'whot'] as const;
export type MatchGame = (typeof MATCH_GAMES)[number];
export const MATCH_NAMES: Record<MatchGame, string> = { ludo: 'Ludo', whot: 'Whot' };
export const MAX_OPPONENTS = 3;

export type MatchPlayer = { person: Person; status: 'invited' | 'joined' | 'declined' | 'left'; seat: number | null; bot: boolean; host: boolean };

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
  createdAt: string;
};

export type MatchSummary = Pick<Match, 'id' | 'game' | 'status' | 'isHost' | 'me' | 'players' | 'winner' | 'createdAt'> & { myTurn: boolean };
export type MatchAction = { type: 'roll' } | { type: 'move'; token: number } | { type: 'play'; cardId: string; request?: string } | { type: 'market' };

/** A match, kept current: the server pings when it changes, with a slow poll in case a ping is missed. */
export function useMatch<S>(id: string | undefined) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['match', id],
    enabled: !!id,
    queryFn: () => api<Match<S>>(`/games/matches/${id}`),
    refetchInterval: (q) => (q.state.data?.status === 'playing' || q.state.data?.status === 'waiting' ? 5_000 : false),
  });
  useSocketEvent<{ id: string; version: number }>('match', (m) => {
    if (m.id !== id) return;
    if ((query.data?.version ?? -1) < m.version) void query.refetch();
  });
  const set = (m: Match<S>) => qc.setQueryData(['match', id], m);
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
    start: () => post('/start'),
    leave: () => post('/leave'),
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

export async function createMatch(game: MatchGame, people: string[]) {
  return api<Match>('/games/matches', { method: 'POST', body: { game, people } });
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
