import { requireOptionalNativeModule } from 'expo';
import { api } from './api';
import type { Me, Person } from './types';

/** "Wuse, Abuja", or whichever of the two is known. */
export function placeOf(p: Pick<Person, 'town' | 'city'> | Pick<Me, 'town' | 'city'>) {
  const { town, city } = p;
  if (town && city && town.toLowerCase() !== city.toLowerCase()) return `${town}, ${city}`;
  return town || city || null;
}

/** Builds made before location was added don't have it. */
export const canLocate = !!requireOptionalNativeModule('ExpoLocation');

/**
 * The town, city and country this phone is in. The phone turns its position into names; only the
 * names ever leave it, and only once the person saves.
 */
export async function locate(): Promise<{ town: string; city: string; region: string; country: string | null } | 'denied' | null> {
  const Location = await import('expo-location');
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return 'denied';
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const [a] = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
  if (!a) return null;
  const city = a.city ?? a.subregion ?? a.region ?? '';
  const town = a.district ?? (a.city ? a.subregion : null) ?? '';
  // The state: "Lagos State" reads better as "Lagos", like the event lists.
  const region = (a.region ?? '').replace(/\s+(State|Province|Region)$/i, '');
  return city || town ? { town: town === city ? '' : town, city, region, country: a.isoCountryCode?.toUpperCase() ?? null } : null;
}

/**
 * Sets your place from where the phone is: the API picks the nearest listed town and city and
 * keeps only their names. `ask` false never shows the permission prompt (the quiet refresh on launch).
 * 'denied': no permission yet (asking again may work); 'blocked': the phone won't ask again, so
 * it has to be turned on in Settings.
 */
export async function locateMe(ask: boolean): Promise<Me | 'denied' | 'blocked' | null> {
  if (!canLocate) return null;
  const Location = await import('expo-location');
  const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return perm.canAskAgain ? 'denied' : 'blocked';
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  try {
    return await api<Me>('/me/location', { method: 'POST', body: { lat: coords.latitude, lon: coords.longitude } });
  } catch {
    return null;
  }
}
