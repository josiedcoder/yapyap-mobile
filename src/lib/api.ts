import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** The YapLive API. EXPO_PUBLIC_API_URL overrides app.json's extra.apiUrl (local dev). */
export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL ?? (Constants.expoConfig?.extra?.apiUrl as string) ?? 'https://api.yapliveapp.com';

export type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };

const KEY = 'yapyap.tokens';
const store = {
  get: () => (Platform.OS === 'web' ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY)),
  set: (v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(KEY, v) : SecureStore.setItemAsync(KEY, v)),
  del: () => (Platform.OS === 'web' ? AsyncStorage.removeItem(KEY) : SecureStore.deleteItemAsync(KEY)),
};

let tokens: Tokens | null = null;
let loaded = false;
const listeners = new Set<(t: Tokens | null) => void>();

export async function loadTokens() {
  if (!loaded) {
    loaded = true;
    try {
      const raw = await store.get();
      tokens = raw ? (JSON.parse(raw) as Tokens) : null;
    } catch {
      tokens = null;
    }
  }
  return tokens;
}

export function currentTokens() {
  return tokens;
}

export async function setTokens(next: Tokens | null) {
  tokens = next;
  if (next) await store.set(JSON.stringify(next));
  else await store.del();
  listeners.forEach((l) => l(next));
}

export function onTokens(listener: (t: Tokens | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  if (!tokens) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens!.refreshToken }),
      });
      if (!res.ok) {
        if (res.status === 401) await setTokens(null);
        return false;
      }
      const body = (await res.json()) as { tokens: Tokens };
      await setTokens(body.tokens);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

type Options = { method?: string; body?: unknown; headers?: Record<string, string> };

/** Calls the API. Signs requests when signed in, and refreshes an expired token once. */
export async function api<T = unknown>(path: string, { method = 'GET', body, headers }: Options = {}): Promise<T> {
  await loadTokens();
  const send = () =>
    fetch(`${API_URL}/v1${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(tokens && { authorization: `Bearer ${tokens.accessToken}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && tokens && !path.startsWith('/auth/')) {
      if (await refresh()) res = await send();
    }
  } catch {
    throw new ApiError(0, 'offline', "Can't reach YapLive. Check your connection.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = (data as { error?: { code?: string; message?: string } }).error;
    throw new ApiError(res.status, error?.code ?? 'error', error?.message ?? 'Something went wrong');
  }
  return data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/** Uploads a local file (from the picker or camera) and returns its key for the API. */
export async function upload(kind: 'avatar' | 'photo' | 'clip' | 'story' | 'event' | 'house' | 'chat' | 'live' | 'verify' | 'voice' | 'kyc', uri: string, contentType: string) {
  const blob = await (await fetch(uri)).blob();
  const type = contentType || blob.type || 'image/jpeg';
  const start = await api<{ key: string; url: string }>('/uploads', { method: 'POST', body: { kind, contentType: type, size: blob.size } });
  const res = await fetch(start.url, { method: 'PUT', headers: { 'content-type': type }, body: blob });
  if (!res.ok) throw new ApiError(res.status, 'upload_failed', "The upload didn't go through. Try again.");
  return start.key;
}
