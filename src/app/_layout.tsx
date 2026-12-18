import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import '@/lib/livekit-setup';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, ThemeProvider, usePathname, type Theme } from 'expo-router';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LaunchIntro } from '@/components/launch-intro';
import { MiniLive } from '@/components/mini-live';
import { PushManager } from '@/components/push-manager';
import { useAppUpdate, useRecheckOnForeground } from '@/lib/app-version';
import { locateMe } from '@/lib/place';
import { queryClient, SessionProvider, useSession } from '@/lib/session';
import { AppThemeProvider, useTheme } from '@/lib/theme';
import type { Palette, Scheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

const games = ['whot', 'truth-dare', 'ludo', 'snakes', 'trivia', 'draw-guess', 'chess', 'checkers', 'penalty', 'basketball', 'bowling', 'golf', 'pool'];

/** Colours for the navigator itself (screen backgrounds during transitions). */
function navTheme(scheme: Scheme, colors: Palette): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: { ...base.colors, primary: colors.yellow, background: colors.bg, card: colors.bg, text: colors.text, border: colors.line },
  };
}

export default function RootLayout() {
  return (
    <KeyboardProvider>
      <QueryClientProvider client={queryClient}>
        <AppThemeProvider>
          <SessionProvider>
            <Root />
          </SessionProvider>
        </AppThemeProvider>
      </QueryClientProvider>
    </KeyboardProvider>
  );
}

/**
 * Outdated app: the update screen and nothing else. First run: the tour. Guests out of
 * time: sign up before going on.
 */
/** Once each time the app opens: refresh where you are, if location is already allowed (never asks). */
let relocated = false;
function useLocationOnLaunch(on: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!on || relocated) return;
    relocated = true;
    void locateMe(false)
      .then((me) => {
        if (me && me !== 'denied') qc.setQueryData(['me'], me);
      })
      .catch(() => {});
  }, [on, qc]);
}

function Gate() {
  const { ready, onboarded, guestExpired, signedIn, me } = useSession();
  // Everyone finishes setting up their profile (photo, nationality, where they are), however
  // they signed up (email, Apple or Google) and even if they closed the app halfway.
  const setupPending = signedIn && me?.profileDone === false;
  const { required: updateRequired } = useAppUpdate();
  useRecheckOnForeground();
  useLocationOnLaunch(signedIn && me?.profileDone === true);
  const path = usePathname();
  useEffect(() => {
    if (!ready) return;
    if (updateRequired) {
      if (path !== '/update') {
        // Close any modal (a live, a game) so the update screen is the only thing left.
        if (router.canDismiss()) router.dismissAll();
        router.replace('/update');
      }
    } else if (path === '/update') router.replace('/');
    else if (!onboarded && path !== '/onboarding') router.replace('/onboarding');
    // (The sign-in screens open setup themselves once you're in.)
    else if (setupPending && !['/profile-setup', '/sign-up', '/sign-in', '/forgot-password'].includes(path)) router.push('/profile-setup');
    else if (guestExpired && !signedIn && !['/sign-up', '/sign-in', '/forgot-password', '/profile-setup'].includes(path)) {
      router.push({ pathname: '/sign-up', params: { forced: '1' } });
    }
  }, [ready, updateRequired, onboarded, guestExpired, signedIn, setupPending, path]);
  return <PushManager blocked={!ready || updateRequired || !onboarded} />;
}

function Root() {
  const { scheme, colors } = useTheme();
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  const { ready } = useSession();
  // The animated logo covers launch: it hides the native launch screen itself, and stays
  // until the session is ready underneath.
  const [intro, setIntro] = useState(true);
  const endIntro = useCallback(() => setIntro(false), []);

  if (!loaded && !error) return null;

  return (
    <>
      {ready && <App scheme={scheme} colors={colors} />}
      {intro && <LaunchIntro ready={ready} onDone={endIntro} />}
    </>
  );
}

function App({ scheme, colors }: { scheme: Scheme; colors: Palette }) {
  return (
    // Expo Router reports zero insets on web; this provider measures the real ones
    // (notch, home bar) there too. On phones it reports the same insets as before.
    <SafeAreaProvider>
    <ThemeProvider value={navTheme(scheme, colors)}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="live/[id]" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="go-live" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="story/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="host-live" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="premium" options={{ presentation: 'modal' }} />
        {/* Games: full screen, and no swipe-to-close mid-game. */}
        <Stack.Screen name="match/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        {games.map((g) => (
          <Stack.Screen key={g} name={`play/${g}`} options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        ))}
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="sign-up" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        {/* Opened from sign-up, which is a modal: on iPhone an ordinary screen pushed from a modal
            opens underneath it, so these are modals too. */}
        <Stack.Screen name="sign-in" options={{ presentation: 'fullScreenModal', animation: 'slide_from_right' }} />
        <Stack.Screen name="forgot-password" options={{ presentation: 'fullScreenModal', animation: 'slide_from_right' }} />
        <Stack.Screen name="profile-setup" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="update" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="notification-settings" />
      </Stack>
      <Gate />
      <MiniLive />
    </ThemeProvider>
    </SafeAreaProvider>
  );
}
