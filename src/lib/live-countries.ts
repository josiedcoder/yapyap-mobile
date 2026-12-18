import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from './session';

const KEY = 'yapyap.liveCountries';

/** Time zones of the places most people are in, for guests whose country we don't know yet. */
const ZONE_COUNTRY: Record<string, string> = {
  'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA', 'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA',
  'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Addis_Ababa': 'ET', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Kampala': 'UG', 'Africa/Kigali': 'RW',
  'Africa/Douala': 'CM', 'Africa/Abidjan': 'CI', 'Africa/Dakar': 'SN', 'Africa/Lusaka': 'ZM', 'Africa/Harare': 'ZW', 'Africa/Luanda': 'AO',
  'Africa/Kinshasa': 'CD', 'Africa/Porto-Novo': 'BJ', 'Africa/Lome': 'TG', 'Africa/Freetown': 'SL', 'Africa/Monrovia': 'LR',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Istanbul': 'TR', 'Europe/Moscow': 'RU', 'Europe/Kyiv': 'UA', 'Europe/Warsaw': 'PL',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD',
  'Asia/Jakarta': 'ID', 'Asia/Manila': 'PH', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Singapore': 'SG', 'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Australia/Sydney': 'AU', 'Pacific/Auckland': 'NZ',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Toronto': 'CA',
  'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR', 'America/Argentina/Buenos_Aires': 'AR', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'America/Jamaica': 'JM',
};

export function deviceCountry() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return ZONE_COUNTRY[zone] ?? null;
  } catch {
    return null;
  }
}

/** Countries suggested even when nobody there is live right now. */
export const TOP_COUNTRIES = ['NG', 'GH', 'KE', 'ZA', 'US', 'GB', 'IN', 'PH', 'EG', 'BR', 'ID', 'TR', 'AE', 'CA'];

/**
 * Which countries' lives come first on Home. Saved on this phone. Until someone picks, it's
 * their own country (from their profile, else the phone's time zone).
 */
export function useLiveCountries() {
  const qc = useQueryClient();
  const { me } = useSession();
  const mine = me?.country ?? deviceCountry();
  const saved = useQuery({
    queryKey: ['live-countries'],
    queryFn: async () => {
      const raw = await AsyncStorage.getItem(KEY).catch(() => null);
      try {
        const list = raw ? (JSON.parse(raw) as unknown) : null;
        return Array.isArray(list) ? list.filter((c): c is string => typeof c === 'string') : null;
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
  });
  const countries = saved.data ?? (mine ? [mine] : []);
  const save = (list: string[] | null) => {
    qc.setQueryData(['live-countries'], list);
    void (list ? AsyncStorage.setItem(KEY, JSON.stringify(list)) : AsyncStorage.removeItem(KEY)).catch(() => {});
  };
  return { countries, mine, ready: !saved.isPending, custom: saved.data != null, save };
}
