import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from './api';

// Force update: the API names the oldest app version still allowed on each platform
// (MIN_APP_VERSION_IOS / _ANDROID). Older apps get the update screen and nothing else.

type VersionInfo = { minVersion: string; storeUrl: string; message: string | null };

/** This build's version, from app.json ("1.0.0"). */
export const appVersion = Constants.expoConfig?.version ?? '0.0.0';

const CACHE_KEY = 'yapyap.versionInfo';

/** -1, 0 or 1, comparing dotted numbers segment by segment ("1.10.0" > "1.9.2"). */
export function compareVersions(a: string, b: string) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Asks the API at launch and whenever the app comes back to the front. Offline, the last
 * answer stands, so an outdated app stays blocked without a connection too.
 */
async function fetchVersionInfo(): Promise<VersionInfo | null> {
  try {
    const info = await api<VersionInfo>(`/app/version?platform=${Platform.OS}`);
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(info)).catch(() => {});
    return info;
  } catch {
    const cached = await AsyncStorage.getItem(CACHE_KEY).catch(() => null);
    return cached ? (JSON.parse(cached) as VersionInfo) : null;
  }
}

export function useAppUpdate() {
  const query = useQuery({
    queryKey: ['app-version'],
    queryFn: fetchVersionInfo,
    // The web preview always runs the latest code.
    enabled: Platform.OS !== 'web',
    staleTime: 60_000,
    retry: false,
  });
  const info = query.data ?? null;
  return {
    required: !!info && compareVersions(appVersion, info.minVersion) < 0,
    current: appVersion,
    latest: info?.minVersion ?? appVersion,
    storeUrl: info?.storeUrl ?? null,
    message: info?.message ?? null,
  };
}

/** Checks again each time the app returns to the front. Mount once. */
export function useRecheckOnForeground() {
  const client = useQueryClient();
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        client.invalidateQueries({ queryKey: ['app-version'] });
        void fetchUpdate();
      }
    });
    return () => sub.remove();
  }, [client]);
}

// Over-the-air updates (EAS Update): text, translations and fixes without a store release.
// The app checks when it opens; this also checks when it comes back to the front (at most every
// 30 minutes) and downloads quietly. The new version starts the next time the app opens, never
// in the middle of a live.
let lastCheck = 0;
async function fetchUpdate() {
  if (__DEV__ || Platform.OS === 'web' || Date.now() - lastCheck < 30 * 60_000) return;
  lastCheck = Date.now();
  try {
    const Updates = await import('expo-updates');
    if (!Updates.isEnabled) return;
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // Offline or the update server is busy: the next check tries again.
  }
}
