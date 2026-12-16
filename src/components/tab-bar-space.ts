import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The floating glass tab bar on iPhone: its height and how far it sits above the bottom edge. */
export const FLOATING_BAR = Platform.OS === 'ios';
export const BAR_HEIGHT = 62;

export function useBarBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom - 8, 12);
}

/**
 * Extra room a tab screen leaves at the bottom of its scrolling content (and under floating
 * buttons) so nothing hides behind the floating tab bar. Zero where the bar sits in the layout.
 */
export function useTabBarSpace() {
  const bottom = useBarBottom();
  return FLOATING_BAR ? BAR_HEIGHT + bottom + 8 : 0;
}
