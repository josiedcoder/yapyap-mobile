import { requireOptionalNativeModule } from 'expo';
import type { Me, Person } from './types';

/** "Wuse, Abuja", or whichever of the two is known. */
export function placeOf(p: Pick<Person, 'town' | 'city'> | Pick<Me, 'town' | 'city'>) {
  const { town, city } = p;
  if (town && city && town.toLowerCase() !== city.toLowerCase()) return `${town}, ${city}`;
  return town || city || null;
}

/** Builds made before location was added don't have it; the fields can still be typed in. */
export const canLocate = !!requireOptionalNativeModule('ExpoLocation');

/**
 * The town, city and country this phone is in. The phone turns its position into names; only the
 * names ever leave it, and only once the person saves.
 */
export async function locate(): Promise<{ town: string; city: string; country: string | null } | 'denied' | null> {
  const Location = await import('expo-location');
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return 'denied';
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const [a] = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
  if (!a) return null;
  const city = a.city ?? a.subregion ?? a.region ?? '';
  const town = a.district ?? (a.city ? a.subregion : null) ?? '';
  return city || town ? { town: town === city ? '' : town, city, country: a.isoCountryCode?.toUpperCase() ?? null } : null;
}
