import AsyncStorage from '@react-native-async-storage/async-storage';
import { setGamePlayer } from '@/data/sample';
import { focusManager, QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { api, loadTokens, onTokens, setTokens, type Tokens } from './api';
import { liveScreen, miniLive } from './mini-live';
import { useSocketEvent } from './realtime';
import type { Me, Person } from './types';
import { unregisterPush } from './push';
import { identifyBuyer } from './purchases';

// Who's using the app. Guests browse freely; actions that need an account (chat, gifts,
// follows, going live, posting) open sign-up, and after 10 minutes of guest use in all
// the app asks them to sign up before going on.

// Polling and refetching pause while the app is in the background: React Query only knows
// the app's state if it's told (on the web it watches the tab itself).
if (Platform.OS !== 'web') AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false } },
});

export const GUEST_LIMIT_SECONDS = 10 * 60;
const GUEST_KEY = 'yapyap.guestSeconds';
const ONBOARDED_KEY = 'yapyap.onboarded';

type AuthResult = { user: Me; tokens: Tokens; isNew: boolean };

type Session = {
  ready: boolean;
  me: Me | null;
  signedIn: boolean;
  onboarded: boolean;
  guestExpired: boolean;
  finishOnboarding: () => Promise<void>;
  /** Saves a sign-in from any method, then goes to the profile step or back. */
  completeSignIn: (result: AuthResult) => Promise<void>;
  signOut: () => Promise<void>;
  /** True when signed in. Otherwise opens sign-up (with why) and returns false. */
  requireAuth: (reason?: string) => boolean;
  refreshMe: () => void;
};

const Ctx = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [hasTokens, setHasTokens] = useState<boolean | null>(null);
  const [onboarded, setOnboarded] = useState(true);
  const [guestSeconds, setGuestSeconds] = useState(0);
  const [prefsReady, setPrefsReady] = useState(false);

  useEffect(() => {
    void (async () => {
      const [t, o, g] = await Promise.all([loadTokens(), AsyncStorage.getItem(ONBOARDED_KEY), AsyncStorage.getItem(GUEST_KEY)]);
      setHasTokens(!!t);
      setOnboarded(o === '1');
      setGuestSeconds(Number(g) || 0);
      setPrefsReady(true);
    })();
    return onTokens((t) => setHasTokens(!!t));
  }, []);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('/me'),
    enabled: !!hasTokens,
    staleTime: 60_000,
  });
  const me = hasTokens ? (meQuery.data ?? null) : null;
  useEffect(() => setGamePlayer(me ? { name: me.name, initial: me.initial, avatar: typeof me.avatar === 'string' ? me.avatar : null } : null), [me]);
  const signedIn = !!hasTokens && !!me;
  // Store purchases belong to the signed-in account (undefined: still finding out).
  const buyerId = hasTokens === false ? null : me?.id;
  useEffect(() => {
    if (buyerId !== undefined) void identifyBuyer(buyerId);
  }, [buyerId]);

  // Live balances: gifts in, coins out.
  useSocketEvent<{ coins?: number; stars?: number }>('wallet', (balances) => {
    qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, ...balances } : old));
    void qc.invalidateQueries({ queryKey: ['wallet'] });
  });
  useSocketEvent('notification', () => {
    void qc.invalidateQueries({ queryKey: ['badges'] });
    void qc.invalidateQueries({ queryKey: ['notifications'] });
  });
  useSocketEvent('message', () => {
    void qc.invalidateQueries({ queryKey: ['badges'] });
    void qc.invalidateQueries({ queryKey: ['conversations'] });
  });

  // The guest clock: counts foreground time until they sign up.
  useEffect(() => {
    if (!prefsReady || hasTokens || !onboarded) return;
    const tick = setInterval(() => {
      if (AppState.currentState === 'active') setGuestSeconds((s) => s + 5);
    }, 5000);
    return () => clearInterval(tick);
  }, [prefsReady, hasTokens, onboarded]);
  useEffect(() => {
    if (prefsReady && guestSeconds > 0) void AsyncStorage.setItem(GUEST_KEY, String(guestSeconds));
  }, [prefsReady, guestSeconds]);

  const guestExpired = prefsReady && hasTokens === false && onboarded && guestSeconds >= GUEST_LIMIT_SECONDS;

  const finishOnboarding = useCallback(async () => {
    await AsyncStorage.setItem(ONBOARDED_KEY, '1');
    setOnboarded(true);
  }, []);

  const completeSignIn = useCallback(
    async (result: AuthResult) => {
      qc.setQueryData(['me'], result.user);
      await setTokens(result.tokens);
      void qc.invalidateQueries();
      authMovedAt = Date.now();
      if (result.isNew || !result.user.profileDone) router.replace('/profile-setup');
      else if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    },
    [qc],
  );

  const signOut = useCallback(async () => {
    const t = await loadTokens();
    // Close every screen and go home first, and let that finish: signing out can open the
    // sign-up wall, and on iOS a modal opened while others are closing gets lost or stuck.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
    await new Promise((r) => setTimeout(r, 450));
    await unregisterPush();
    if (t) void api('/auth/logout', { method: 'POST', body: { refreshToken: t.refreshToken } }).catch(() => {});
    await setTokens(null);
    qc.clear();
    // Back to the sign-in options (Apple, Google, email), over the home screen.
    openSignUp();
  }, [qc]);

  const requireAuth = useCallback(
    (reason?: string) => {
      if (signedIn) return true;
      openSignUp(reason ? { reason } : {});
      return false;
    },
    [signedIn],
  );

  const value = useMemo<Session>(
    () => ({
      ready: prefsReady && hasTokens !== null && (!hasTokens || !meQuery.isLoading),
      me,
      signedIn,
      onboarded,
      guestExpired,
      finishOnboarding,
      completeSignIn,
      signOut,
      requireAuth,
      refreshMe: () => void meQuery.refetch(),
    }),
    [prefsReady, hasTokens, meQuery, me, signedIn, onboarded, guestExpired, finishOnboarding, completeSignIn, signOut, requireAuth],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionProvider');
  return s;
}

/**
 * Opens sign-up as a screen of its own: a live that's open is closed first (no floating
 * window, no sound behind the form), then sign-up opens once it's gone, since on iOS a modal
 * opened while another is closing gets lost.
 */
/**
 * Sign-up and sign-in screens never ask someone who's already in: if one comes back into view
 * after signing up, it moves on to profile setup (or home) instead. The pause lets the screen's
 * own move after signing in happen first.
 */
export function useLeaveAuthWhenSignedIn() {
  const { signedIn, me } = useSession();
  const focused = useIsFocused();
  const setupDone = me?.profileDone !== false;
  useEffect(() => {
    if (!signedIn || !focused) return;
    const timer = setTimeout(() => {
      // Signing in has just moved on by itself. After Apple or Google, iOS can hold that move
      // while their sheet closes, and moving again here opened profile setup twice.
      if (Date.now() - authMovedAt < 5000) return;
      if (!setupDone) router.replace('/profile-setup');
      else if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    }, 800);
    return () => clearTimeout(timer);
  }, [signedIn, focused, setupDone]);
}

let signUpOpenedAt = 0;
/** When completeSignIn last moved on from the sign-in screens. */
let authMovedAt = 0;
export function openSignUp(params: Record<string, string> = {}) {
  // Once at a time: closing the live changes the screen, which can ask again straight away.
  if (Date.now() - signUpOpenedAt < 1500) return;
  signUpOpenedAt = Date.now();
  miniLive.close();
  if (!liveScreen.isOpen()) return void router.push({ pathname: '/sign-up', params });
  liveScreen.dropFloating();
  if (router.canGoBack()) router.back();
  else router.replace('/');
  setTimeout(() => router.push({ pathname: '/sign-up', params }), 450);
}

/** The person playing games and the like: the signed-in user, or "You" for a guest. */
export function useMePerson(): Person {
  const { me } = useSession();
  return me ?? { id: 'guest', name: 'You', initial: 'Y' };
}
