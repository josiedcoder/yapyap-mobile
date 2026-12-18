import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { regionOf } from '@/data/regions';
import { deviceCountry } from './live-countries';
import { useSession } from './session';

const KEY = 'yapyap.eventPlace';
export type EventPlace = { country: string | null; region: string | null };

/**
 * Where Events are sorted from: online ones from this country first, in-person ones from this
 * state first. Saved on this phone; until someone picks, it's their profile's country and the
 * state their city is in.
 */
export function useEventPlace() {
  const qc = useQueryClient();
  const { me } = useSession();
  const saved = useQuery({
    queryKey: ['event-place'],
    queryFn: async () => {
      const raw = await AsyncStorage.getItem(KEY).catch(() => null);
      try {
        const v = raw ? (JSON.parse(raw) as EventPlace) : null;
        return v && typeof v === 'object' ? { country: v.country ?? null, region: v.region ?? null } : null;
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
  });
  const country = me?.country ?? deviceCountry();
  const place: EventPlace = saved.data ?? { country, region: regionOf(country, me?.city) };
  const save = (p: EventPlace | null) => {
    qc.setQueryData(['event-place'], p);
    void (p ? AsyncStorage.setItem(KEY, JSON.stringify(p)) : AsyncStorage.removeItem(KEY)).catch(() => {});
  };
  return { place, ready: !saved.isPending, save };
}
