import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { deviceId } from '@/lib/device-id';
import { useSession } from '@/lib/session';
import type { Me, Rewards } from '@/lib/types';

// Daily rewards (check-in, tasks, level). The API counts progress itself; the app sends its
// time zone, so days end at the person's midnight, and a device id when collecting.

function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

const path = () => {
  const tz = timeZone();
  return tz ? `/rewards?tz=${encodeURIComponent(tz)}` : '/rewards';
};

export function useRewards() {
  const { signedIn } = useSession();
  return useQuery({ queryKey: ['rewards'], enabled: signedIn, queryFn: () => api<Rewards>(path()), staleTime: 30_000 });
}

type Claimed = { bonusCoins: number; xp: number; rewards: Rewards; reward?: number; bonus?: number; streak?: number; spotlight?: boolean };

export function useClaim() {
  const qc = useQueryClient();
  const done = (r: Claimed) => {
    qc.setQueryData(['rewards'], r.rewards);
    qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, bonusCoins: r.bonusCoins, xp: r.rewards.level.xp, level: r.rewards.level.level } : old));
    void qc.invalidateQueries({ queryKey: ['wallet'] });
    return r;
  };
  return {
    checkIn: async () => done(await api<Claimed>('/rewards/check-in', { method: 'POST', headers: { 'x-device-id': await deviceId() } })),
    claim: async (task: string) => done(await api<Claimed>(`/rewards/tasks/${task}/claim`, { method: 'POST', headers: { 'x-device-id': await deviceId() } })),
  };
}
