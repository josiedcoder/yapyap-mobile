import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { palettes, type Palette, type Scheme } from '@/theme';

export type ThemePreference = 'system' | 'light' | 'dark';
export const themePreferences: { value: ThemePreference; label: string; note: string }[] = [
  { value: 'system', label: 'System', note: 'Match your phone' },
  { value: 'light', label: 'Light', note: 'Light backgrounds' },
  { value: 'dark', label: 'Dark', note: 'Dark backgrounds' },
];

type ThemeValue = {
  scheme: Scheme;
  colors: Palette;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const KEY = 'yapyap.theme';

const ThemeContext = createContext<ThemeValue>({
  scheme: 'dark',
  colors: palettes.dark,
  preference: 'system',
  setPreference: () => {},
});

const isPreference = (v: unknown): v is ThemePreference => v === 'system' || v === 'light' || v === 'dark';

/** Tells the OS which look the app wants, so keyboards, alerts and pickers match. */
function applyToSystem(p: ThemePreference) {
  try {
    Appearance.setColorScheme?.(p === 'system' ? 'unspecified' : p);
  } catch {
    // Not available on web.
  }
}

/**
 * Holds the Light / Dark / System choice. Renders nothing until the saved
 * choice has loaded, so the app never flashes the wrong theme.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        const p = isPreference(v) ? v : 'system';
        applyToSystem(p);
        setPref(p);
      })
      .catch(() => setPref('system'));
  }, []);

  const value = useMemo<ThemeValue | null>(() => {
    if (!preference) return null;
    const scheme: Scheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
    return {
      scheme,
      colors: palettes[scheme],
      preference,
      setPreference: (p) => {
        applyToSystem(p);
        setPref(p);
        AsyncStorage.setItem(KEY, p).catch(() => {});
      },
    };
  }, [preference, system]);

  // The window colour behind every screen, seen during transitions and keyboard moves.
  const bg = value?.colors.bg;
  useEffect(() => {
    if (bg) SystemUI.setBackgroundColorAsync(bg).catch(() => {});
  }, [bg]);

  if (!value) return null;
  return (
    <ThemeContext value={value}>
      <StatusBar style={value.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeContext>
  );
}

/**
 * Keeps a screen dark whatever the setting: lives, stories and the camera sit
 * on video and photos, where a light background would look wrong.
 */
export function AlwaysDark({ children }: { children: ReactNode }) {
  const parent = use(ThemeContext);
  const value = useMemo(() => ({ ...parent, scheme: 'dark' as const, colors: palettes.dark }), [parent]);
  return (
    <ThemeContext value={value}>
      <StatusBar style="light" />
      {children}
    </ThemeContext>
  );
}

export function useTheme() {
  return use(ThemeContext);
}

export function useColors() {
  return use(ThemeContext).colors;
}

/**
 * Like StyleSheet.create, but built from the palette. Both versions are made
 * once when the file loads; the hook hands back the one for the current theme.
 */
type StyleMap = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends StyleMap>(build: (colors: Palette) => S & StyleMap) {
  const sheets: Record<Scheme, Readonly<S>> = {
    dark: StyleSheet.create(build(palettes.dark)),
    light: StyleSheet.create(build(palettes.light)),
  };
  return function useStyles(): Readonly<S> {
    return sheets[use(ThemeContext).scheme];
  };
}
