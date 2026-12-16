import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './api';
import { useSocketEvent } from './realtime';
import { useSession } from './session';

export type Badges = { notifications: number; messages: number; houses: number };

/** Unread counts for the bell, messages and the Houses tab. */
export function useBadges() {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: ['badges'],
    queryFn: () => api<Badges>('/badges'),
    enabled: signedIn,
    refetchInterval: 60_000,
  }).data;
}

/**
 * Keeps the counts fresh while the app is open: a new house message, chat message or
 * notification refreshes them (and Houses' list) right away. Mount once, in the tab bar.
 */
export function useLiveBadges() {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ['badges'] });
  useSocketEvent('house:unread', () => {
    refresh();
    void qc.invalidateQueries({ queryKey: ['houses'] });
  });
  useSocketEvent('message', refresh);
  useSocketEvent('notification', refresh);
}
