import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Small taps of feedback, phones only. On the web expo-haptics falls back to
 * navigator.vibrate, which buzzes far too long for a tab tap, so it stays off there.
 */
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** The switch in Settings, saved on the device. */
const KEY = 'yapyap.haptics';
let userEnabled = true;
AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === 'off') userEnabled = false;
  })
  .catch(() => {});
export const hapticsEnabled = () => userEnabled;
export const setHapticsEnabled = (on: boolean) => {
  userEnabled = on;
  AsyncStorage.setItem(KEY, on ? 'on' : 'off').catch(() => {});
};

const run = (fn: () => Promise<void>) => {
  if (!supported || !userEnabled) return;
  fn().catch(() => {});
};

export const haptics = {
  /** Picking something from a set: tabs, chips, switches, poll options. */
  select: () => run(() => Haptics.selectionAsync()),
  /** A normal button press or a toggle like Follow. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A heavier moment: long-press, joining a stage. */
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** Something went through: gift sent, ticket bought, you're live. */
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

export type HapticKind = keyof typeof haptics;
