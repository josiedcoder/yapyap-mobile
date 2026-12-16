/**
 * YapLive design tokens. Yellow is only for main actions (Go Live, Join,
 * Get ticket) and unseen stories. LIVE tags are a small red badge.
 * Everything else stays grey.
 *
 * Components read the palette through `useColors()` / `makeStyles()` in
 * src/lib/theme.tsx, so they follow the Light / Dark / System setting.
 * `white` and `overlay` are for text and controls drawn over photos and
 * video, so they are the same in both palettes.
 */
const dark = {
  bg: '#0D0D0F',
  surface: '#18181C',
  surface2: '#222228',
  line: '#2E2E35',
  text: '#F4F4F1',
  muted: '#A3A3AD',
  placeholder: '#2A2A31',
  placeholderIcon: '#5B5B65',
  yellow: '#FFD21F',
  onYellow: '#121212',
  verified: '#5AA9FF',
  alert: '#FF4D4D',
  /** Online dots and money coming in. */
  success: '#3DDC84',
  /** LIVE badge red; dark enough for small white text (5:1). */
  live: '#D7263D',
  /** Unread counts and their times in Houses: WhatsApp's green, with dark text on it. */
  unread: '#25D366',
  onUnread: '#111B21',
  overlay: 'rgba(0,0,0,0.55)',
  white: '#FFFFFF',
};

export type Palette = typeof dark;
export type Scheme = 'light' | 'dark';

const light: Palette = {
  bg: '#FFFFFF',
  surface: '#F2F2F0',
  surface2: '#E7E7E4',
  line: '#E0E0DC',
  text: '#141416',
  muted: '#6B6B74',
  placeholder: '#E6E6EA',
  placeholderIcon: '#A2A2AC',
  yellow: '#FFD21F',
  onYellow: '#121212',
  verified: '#1D7FE6',
  alert: '#E0313B',
  success: '#17944F',
  live: '#D7263D',
  /** Unread counts and their times in Houses: WhatsApp's green, with dark text on it. */
  unread: '#25D366',
  onUnread: '#111B21',
  overlay: 'rgba(0,0,0,0.55)',
  white: '#FFFFFF',
};

export const palettes: Record<Scheme, Palette> = { dark, light };

/** Font family names, as registered in the root layout's useFonts call. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
  display: 'BricolageGrotesque_700Bold',
  displayHeavy: 'BricolageGrotesque_800ExtraBold',
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999,
} as const;

/** Side gutter used by every screen. */
export const gutter = 16;
