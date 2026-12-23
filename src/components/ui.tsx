import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon, type IconName } from '@/components/icon';
import { haptics, type HapticKind } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import { YapPip } from '@/lib/pip';
import type { Img, Person } from '@/lib/types';
import { t, tChildren, useLanguage } from '@/lib/i18n';
import { fonts, gutter, radius, type Palette } from '@/theme';
import { cached } from '@/lib/types';

export type Clip = { video: number | string; poster?: number | string | null };

/* ---------- text ---------- */

type Weight = keyof typeof fonts;

type TxtProps = TextProps & {
  size?: number;
  weight?: Weight;
  color?: string;
  style?: StyleProp<TextStyle>;
};

/** Text in the app's fonts. `weight: 'display'` uses Bricolage Grotesque. */
export function Txt({ size = 14, weight = 'regular', color, style, children, ...rest }: TxtProps) {
  const colors = useColors();
  // Shown in the person's language (src/lib/i18n): redraws when they switch.
  const lang = useLanguage();
  return (
    <Text {...rest} style={[{ fontSize: size, fontFamily: fonts[weight], color: color ?? colors.text }, style]}>
      {tChildren(children, lang)}
    </Text>
  );
}

/* ---------- photos and placeholders ---------- */

type MediaProps = {
  source?: ImageSource | Img;
  /** A muted looping clip shown over the source image (the image is its poster). */
  clip?: Clip;
  style?: StyleProp<ViewStyle>;
  /** Dark shading at the top and bottom so white text on the photo stays readable. */
  scrim?: boolean;
  /** The live being watched: keeps playing in picture in picture when the app goes to the background. */
  pip?: boolean;
  iconSize?: number;
  children?: ReactNode;
};

/** A photo, a looping video, or a grey slot with a person icon when there's neither. */
export function Media({ source, clip, style, scrim, pip, iconSize = 40, children }: MediaProps) {
  const styles = useStyles();
  const colors = useColors();
  const image = source ?? clip?.poster;
  return (
    <View style={[styles.media, style]}>
      {image || clip ? (
        <>
          {image && <Image source={cached(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}
          {clip && <LoopingVideo video={clip.video} pip={pip} />}
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Icon name="user" size={iconSize} color={colors.placeholderIcon} strokeWidth={1.2} />
        </View>
      )}
      {scrim && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.82)']}
          locations={[0, 0.3, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
      )}
      {children}
    </View>
  );
}

function LoopingVideo({ video, pip }: { video: number | string; pip?: boolean }) {
  // Remote clips are kept on the phone after the first play (bundled ones are already local).
  const player = useVideoPlayer(typeof video === 'string' ? { uri: video, useCaching: true } : video, (p) => {
    p.loop = true;
    p.muted = true;
    // iOS only starts picture in picture with an active playback audio session, which a muted
    // player doesn't get unless it asks for the session to itself.
    if (pip) p.audioMixingMode = 'doNotMix';
    p.play();
  });
  // On web the player can only start once the <video> element has mounted.
  useEffect(() => {
    player.play();
  }, [player]);
  // Android pauses videos as the app leaves, picture in picture included: start it again there.
  useEffect(() => {
    if (!pip || !YapPip) return;
    const sub = YapPip.addListener('onChange', (e) => {
      if (e.active) setTimeout(() => player.play(), 300);
    });
    return () => sub.remove();
  }, [pip, player]);
  return (
    <VideoView
      player={player}
      // Web needs an explicit size: a <video> doesn't stretch to its absolute edges.
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      contentFit="cover"
      nativeControls={false}
      pointerEvents="none"
      allowsPictureInPicture={!!pip && Platform.OS === 'ios'}
      startsPictureInPictureAutomatically={!!pip && Platform.OS === 'ios'}
    />
  );
}

/* ---------- avatars ---------- */

type AvatarProps = {
  initial: string;
  source?: Img;
  size?: number;
  ring?: string;
  style?: StyleProp<ViewStyle>;
};

export function Avatar({ initial, source, size = 28, ring: ringProp, style }: AvatarProps) {
  const styles = useStyles();
  const colors = useColors();
  const ring = ringProp ?? colors.bg;
  return (
    <View
      style={[
        styles.center,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surface2,
          borderWidth: ring === 'transparent' ? 0 : 2,
          borderColor: ring,
          overflow: 'hidden',
        },
        style,
      ]}>
      {source ? (
        <Image source={cached(source)} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Txt size={Math.round(size * 0.38)} weight="bold" color={colors.muted}>
          {initial}
        </Txt>
      )}
    </View>
  );
}

/** Shorthand for a person's avatar. */
export function PersonAvatar({ person, size = 28, ring, style }: { person: Person; size?: number; ring?: string; style?: StyleProp<ViewStyle> }) {
  if (person.support) return <SupportAvatar size={size} ring={ring} style={style} />;
  return <Avatar initial={person.initial} source={person.avatar} size={size} ring={ring} style={style} />;
}

/** YapLive Support's picture: the app's smile on yellow (the same mark as the icon, see logo.tsx). */
export function SupportAvatar({ size = 28, ring, style }: { size?: number; ring?: string; style?: StyleProp<ViewStyle> }) {
  const border = ring ? 2 : 0;
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFD21F', borderWidth: border, borderColor: ring, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
        style,
      ]}>
      <Svg width={size * 0.78} height={size * 0.78} viewBox="0 0 100 100">
        <Circle cx={50} cy={30} r={11} fill="#FF3B4E" />
        <Path d="M22 50 Q50 86 78 50" fill="none" stroke="#121212" strokeWidth={13} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export function AvatarStack({ people, size = 28, ring: ringProp, extra }: { people: Person[]; size?: number; ring?: string; extra?: number }) {
  const styles = useStyles();
  const colors = useColors();
  const ring = ringProp ?? colors.bg;
  return (
    <View style={styles.row}>
      {people.map((p, idx) => (
        <PersonAvatar key={p.id} person={p} size={size} ring={ring} style={idx > 0 && { marginLeft: -size * 0.32 }} />
      ))}
      {!!extra && (
        <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, marginLeft: -size * 0.32, backgroundColor: colors.overlay, borderWidth: 2, borderColor: ring }]}>
          <Txt size={Math.round(size * 0.36)} weight="bold" color={colors.white}>
            +{extra}
          </Txt>
        </View>
      )}
    </View>
  );
}

/* ---------- badges ---------- */

/** A small red LIVE tag. Kept compact so it marks the tile without competing with it. */
export function LiveBadge() {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.liveBadge}>
      <View style={styles.liveDot} />
      <Txt size={10} weight="bold" color={colors.white} style={{ letterSpacing: 0.6 }}>
        LIVE
      </Txt>
    </View>
  );
}

/** Small dark label that sits on top of a photo. */
export function DarkPill({ icon, children }: { icon?: IconName; children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[styles.badge, { backgroundColor: colors.overlay }]}>
      {icon && <Icon name={icon} size={13} color={colors.white} strokeWidth={2.2} />}
      <Txt size={11} weight="semibold" color={colors.white}>
        {children}
      </Txt>
    </View>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.tag}>
      <Txt size={11} weight="bold" color={colors.muted}>
        {children}
      </Txt>
    </View>
  );
}

export function Coin({ size = 18, inverted }: { size?: number; inverted?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View
      style={[
        styles.center,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: inverted ? colors.onYellow : colors.yellow },
      ]}>
      <Txt size={size * 0.55} weight="extrabold" color={inverted ? colors.yellow : colors.onYellow}>
        c
      </Txt>
    </View>
  );
}

/**
 * Gold: what people earn from gifts, tickets and houses (coins are what they buy).
 * In code it's still "stars", the name it had first.
 */
export const STAR_COLOR = '#FF9F1C';
export function Star({ size = 18 }: { size?: number }) {
  // A gold bar on an amber disc.
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={12} fill={STAR_COLOR} />
      <Path d="M8.6 7.6h6.8a.8.8 0 0 1 .76.55l2.2 7.2a.8.8 0 0 1-.77 1.05H6.41a.8.8 0 0 1-.77-1.05l2.2-7.2a.8.8 0 0 1 .76-.55z" fill="#fff" />
      <Path d="M9.6 9.4h4.8" stroke={STAR_COLOR} strokeWidth={1.3} strokeLinecap="round" />
    </Svg>
  );
}

export function StarCount({ amount, size = 13 }: { amount: string; size?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.coins}>
      <Star size={size + 4} />
      <Txt size={size} weight="semibold">
        {amount}
      </Txt>
    </View>
  );
}

export function CoinBalance({ amount }: { amount: string }) {
  const styles = useStyles();
  return (
    <View style={styles.coins}>
      <Coin />
      <Txt size={13} weight="semibold">
        {amount}
      </Txt>
    </View>
  );
}

export function VerifiedTick({ size = 14 }: { size?: number }) {
  const colors = useColors();
  return <Icon name="verified" size={size} color={colors.verified} strokeWidth={2} />;
}

/** By the name of a seeded sample person or live: they show how YapLive works; coins can't be spent on them. */
export function SampleTag({ size = 11 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="Sample account" style={{ paddingHorizontal: size * 0.55, height: size + 7, borderRadius: (size + 7) / 2, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center' }}>
      <Txt size={size - 1} weight="bold" color="#FFFFFF">
        Sample
      </Txt>
    </View>
  );
}

/** The Premium crown, shown by a member's name. */
export function PremiumBadge({ size = 14 }: { size?: number }) {
  return (
    <View accessible accessibilityLabel="Premium" style={{ width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="crown" size={size - 3} color="#1A1400" strokeWidth={2.4} />
    </View>
  );
}

/** Premium gold: badges, gold names in lives, the entrance banner. */
export const GOLD = '#FFC83D';

/* ---------- buttons ---------- */

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'light' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  leading?: ReactNode;
  block?: boolean;
  disabled?: boolean;
  /** Feedback on press. Defaults to a light tap; pass false for none. */
  haptic?: HapticKind | false;
  style?: StyleProp<ViewStyle>;
};

const buttonColors = (colors: Palette) => ({
  primary: { bg: colors.yellow, fg: colors.onYellow },
  light: { bg: colors.text, fg: colors.bg },
  ghost: { bg: colors.surface2, fg: colors.text },
});

const buttonSizes = { sm: { h: 32, px: 14, fs: 13 }, md: { h: 44, px: 18, fs: 14 }, lg: { h: 52, px: 20, fs: 16 } } as const;

export function Button({ label, onPress, variant = 'primary', size = 'md', icon, leading, block, disabled, haptic = 'tap', style }: ButtonProps) {
  const colors = useColors();
  const styles = useStyles();
  const c = buttonColors(colors)[variant];
  const s = buttonSizes[size];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (haptic) haptics[haptic]();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: c.bg, height: s.h, paddingHorizontal: s.px, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        block && { alignSelf: 'stretch' },
        style,
      ]}>
      {leading}
      {icon && <Icon name={icon} size={s.fs + 6} color={c.fg} />}
      <Txt size={s.fs} weight="bold" color={c.fg}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** A round icon button. `primary` fills it yellow, for the one main action on a screen. */
export function IconButton({
  name,
  label,
  onPress,
  dot,
  count,
  size = 40,
  color: colorProp,
  primary,
}: {
  name: IconName;
  label: string;
  onPress?: () => void;
  dot?: boolean;
  /** An unread count, shown as a red label; 0 or less shows nothing. */
  count?: number;
  size?: number;
  color?: string;
  primary?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const color = colorProp ?? (primary ? '#121212' : colors.muted);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count && count > 0 ? `${label}, ${count} unread` : label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.center,
        { width: size, height: size, borderRadius: size / 2 },
        primary && { backgroundColor: colors.yellow },
        pressed && (primary ? { opacity: 0.8 } : { backgroundColor: colors.surface2 }),
      ]}>
      <Icon name={name} color={color} strokeWidth={primary ? 2.6 : undefined} />
      {count && count > 0 ? (
        <View style={styles.count}>
          <Text style={styles.countText}>{count > 99 ? '99+' : count}</Text>
        </View>
      ) : (
        dot && <View style={styles.dot} />
      )}
    </Pressable>
  );
}

/* ---------- chips ---------- */

/** A sideways-scrolling row of filter chips. The row has a fixed height so it never gets squashed. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  style,
  height,
  small,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
  height?: number;
  /** Smaller outlined chips, for a choice nested under tabs. */
  small?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <ScrollView showsVerticalScrollIndicator={false}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.chips, style]}
      style={{ flexGrow: 0, flexShrink: 0, height: height ?? (small ? 40 : 52) }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (!on) haptics.select();
              onChange(o);
            }}
            style={small ? [styles.chipSmall, on && { borderColor: colors.text }] : [styles.chip, on && { backgroundColor: colors.text }]}>
            <Txt size={small ? 12 : 13} weight="semibold" color={on ? (small ? colors.text : colors.bg) : colors.muted}>
              {o}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ---------- screen pieces ---------- */

export function ScreenTitle({ title, children }: { title: string; children?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.titleRow}>
      <Txt size={26} weight="display" style={{ flex: 1, letterSpacing: -0.5 }}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.sectionHead}>
      <Txt size={17} weight="display">
        {title}
      </Txt>
      {action &&
        (onAction ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Txt size={13} weight="semibold" color={colors.muted}>
              {action}
            </Txt>
          </Pressable>
        ) : (
          // Without an action it's a label, like a count: a small pill.
          <View style={styles.sectionLabel}>
            <Txt size={12} weight="bold" color={colors.text}>
              {action}
            </Txt>
          </View>
        ))}
    </View>
  );
}

/* ---------- headers, rows and sheets ---------- */

/** Top bar for pushed screens: back arrow, title, optional actions on the right. */
export function Header({ title, subtitle, children, onBack }: { title?: string; subtitle?: string; children?: ReactNode; onBack?: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack ?? (() => router.back())} hitSlop={8} style={styles.back}>
        <Icon name="back" />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        {title && (
          <Txt size={19} weight="display" numberOfLines={1}>
            {title}
          </Txt>
        )}
        {subtitle && (
          <Txt size={12} color={colors.muted} numberOfLines={1}>
            {subtitle}
          </Txt>
        )}
      </View>
      {children}
    </View>
  );
}

/** Underlined text tabs, like the ones on Home. */
export function UnderlineTabs<T extends string>({ options, value, onChange, scroll }: { options: readonly T[]; value: T; onChange: (v: T) => void; scroll?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const items = options.map((t) => {
    const on = t === value;
    return (
      <Pressable
        key={t}
        onPress={() => {
          if (!on) haptics.select();
          onChange(t);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={[styles.utab, !scroll && { flex: 1, alignItems: 'center' }, on && styles.utabOn]}>
        <Txt weight="semibold" color={on ? colors.text : colors.muted}>
          {t}
        </Txt>
      </Pressable>
    );
  });
  if (scroll) {
    return (
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} style={styles.utabsScroll} contentContainerStyle={styles.utabsInner}>
        {items}
      </ScrollView>
    );
  }
  return <View style={[styles.utabsScroll, styles.utabsInner, { flexDirection: 'row' }]}>{items}</View>;
}

/** Main sub-tabs: each option sits in a round pill; the chosen one is filled. `icons` go before the names. */
export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  trailing,
  icons,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  trailing?: ReactNode;
  icons?: Partial<Record<T, (color: string) => ReactNode>>;
}) {
  const styles = useStyles();
  const colors = useColors();
  const pills = options.map((t) => {
    const on = t === value;
    const icon = icons?.[t];
    return (
      <Pressable
        key={t}
        onPress={() => {
          if (!on) haptics.select();
          onChange(t);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={[styles.pillTab, !!icon && styles.pillTabIcon, on && { backgroundColor: colors.text }]}>
        {icon?.(on ? colors.bg : colors.muted)}
        <Txt size={icons ? 14 : 15} weight="bold" color={on ? colors.bg : colors.muted} numberOfLines={1} adjustsFontSizeToFit={!!icons} minimumFontScale={0.8} style={icons ? { flexShrink: 1 } : undefined}>
          {t}
        </Txt>
      </Pressable>
    );
  });
  // With icons the tabs share the row evenly, so all of them always show.
  if (icons && !trailing) return <View style={styles.pillTabsFill}>{pills}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillTabsScroll} contentContainerStyle={[styles.pillTabs, !!trailing && { flexGrow: 1 }]}>
      {pills}
      {trailing && (
        <>
          <View style={{ flex: 1 }} />
          {trailing}
        </>
      )}
    </ScrollView>
  );
}

/** Quiet tabs one level down: plain text, the chosen one bright with a small dot under it. */
export function TextTabs<T extends string>({
  options,
  value,
  onChange,
  style,
  trailing,
  icon,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
  trailing?: ReactNode;
  /** A small picture before each tab's name (a game's logo, say). */
  icon?: (option: T, on: boolean) => ReactNode;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.textTabsScroll, icon && { height: 46 }]} contentContainerStyle={[styles.textTabs, style]}>
      {options.map((t) => {
        const on = t === value;
        return (
          <Pressable
            key={t}
            onPress={() => {
              if (!on) haptics.select();
              onChange(t);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
            style={styles.textTab}>
            <View style={icon && styles.textTabIconed}>
              {icon?.(t, on)}
              <Txt size={14} weight={on ? 'bold' : 'semibold'} color={on ? colors.text : colors.muted}>
                {t}
              </Txt>
            </View>
            <View style={[styles.textTabDot, on && { backgroundColor: colors.yellow }]} />
          </Pressable>
        );
      })}
      {trailing}
    </ScrollView>
  );
}

/** A row in a grouped list: icon, label, note, chevron (or anything on the right). */
export function ListRow({
  icon,
  leading,
  label,
  note,
  sub,
  right,
  onPress,
  last,
  danger,
}: {
  icon?: IconName;
  /** Shown in place of the icon, e.g. a flag. */
  leading?: ReactNode;
  label: string;
  note?: string;
  sub?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
  danger?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listRow, !last && styles.listLine, pressed && { backgroundColor: colors.surface2 }]}>
      {leading ?? (icon && <Icon name={icon} color={danger ? colors.alert : colors.muted} />)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="semibold" color={danger ? colors.alert : colors.text}>
          {label}
        </Txt>
        {sub && (
          <Txt size={12} color={colors.muted} style={{ marginTop: 2 }}>
            {sub}
          </Txt>
        )}
      </View>
      {note && (
        <Txt size={13} color={colors.muted}>
          {note}
        </Txt>
      )}
      {/* Pass right={null} to hide the chevron. */}
      {right !== undefined ? right : onPress && <Icon name="chevron" size={16} color={colors.muted} />}
    </Pressable>
  );
}

/** Rounded box that groups ListRows. */
export function Group({ children, title, style }: { children: ReactNode; title?: string; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const colors = useColors();
  const lang = useLanguage();
  return (
    <View style={style}>
      {title && (
        // Translated before it's put in capitals, so it still matches the dictionary.
        <Txt size={12} weight="bold" color={colors.muted} style={styles.groupTitle}>
          {t(title, lang).toUpperCase()}
        </Txt>
      )}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

/** A switch in the app's colours that ticks when flipped. */
/**
 * An on/off switch, drawn by the app (the system Switch on iPhone can skip its colours until
 * it's first flipped). Yellow when on, like the rest of YapLive's accents.
 */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(value ? 20 : 0, { duration: 160 }) }] }));
  const track = useAnimatedStyle(() => ({ backgroundColor: withTiming(value ? colors.yellow : colors.surface2, { duration: 160 }) }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        onChange(!value);
      }}>
      <Animated.View style={[styles.toggle, track]}>
        <Animated.View style={[styles.toggleKnob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

/** Labelled text input. */
export function Field({ label, hint, style, ...input }: TextInputProps & { label: string; hint?: string }) {
  const styles = useStyles();
  const colors = useColors();
  const lang = useLanguage();
  return (
    <View style={{ gap: 6 }}>
      <Txt size={12} weight="semibold" color={colors.muted}>
        {label}
      </Txt>
      <TextInput placeholderTextColor={colors.muted} {...input} placeholder={input.placeholder ? t(input.placeholder, lang) : input.placeholder} style={[styles.field, input.multiline && { height: 96, paddingTop: 12, textAlignVertical: 'top' }, style]} />
      {hint && (
        <Txt size={12} color={colors.muted}>
          {hint}
        </Txt>
      )}
    </View>
  );
}

/** Bottom sheet over a dimmed backdrop (`clear`: no dimming, to watch what's behind it change). */
export function Sheet({ open, onClose, children, title, clear }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; clear?: boolean }) {
  const styles = useStyles();
  // On close, put the keyboard away first and take the sheet down a moment later: tearing an
  // iOS modal down while a search field in it still has the keyboard can crash the app.
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open || !shown) return;
    const typing = Keyboard.isVisible();
    Keyboard.dismiss();
    const timer = setTimeout(() => setShown(false), typing ? 250 : 0);
    return () => clearTimeout(timer);
  }, [open, shown]);
  return (
    // Translucent bars let the keyboard library see the keyboard inside the modal on Android.
    <Modal visible={shown} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={[styles.backdrop, clear && { backgroundColor: 'transparent' }]} onPress={onClose} accessibilityLabel="Close" />
      <KeyboardAvoidingView behavior="padding">
      <SafeAreaView edges={['bottom']} style={styles.sheet}>
        <View style={styles.grab} />
        {title && (
          <Txt size={18} weight="display" style={{ marginBottom: 4 }}>
            {title}
          </Txt>
        )}
        {children}
      </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Centered message for an empty list. */
export function Empty({ icon = 'search', title, note }: { icon?: IconName; title: string; note?: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={26} color={colors.muted} />
      </View>
      <Txt weight="bold">{title}</Txt>
      {note && (
        <Txt size={13} color={colors.muted} style={{ textAlign: 'center', maxWidth: 260, lineHeight: 19 }}>
          {note}
        </Txt>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  toggle: { width: 51, height: 31, borderRadius: 16, padding: 2, justifyContent: 'center' },
  toggleKnob: { width: 27, height: 27, borderRadius: 14, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  media: { overflow: 'hidden', backgroundColor: colors.placeholder },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 22, paddingHorizontal: 8, borderRadius: 6 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 18, paddingHorizontal: 6, borderRadius: 4, backgroundColor: colors.live },
  liveDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.white },
  tag: { backgroundColor: colors.surface2, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingLeft: 8, paddingRight: 12, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.pill },
  count: { position: 'absolute', top: 1, left: '58%', minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.alert, borderWidth: 2, borderColor: colors.bg },
  countText: { color: '#fff', fontSize: 10, lineHeight: 12, fontFamily: fonts.bold, fontVariant: ['tabular-nums'] },
  dot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.alert, borderWidth: 2, borderColor: colors.bg },
  chips: { gap: 8, paddingHorizontal: gutter, alignItems: 'center' },
  chipSmall: { height: 28, paddingHorizontal: 11, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  pillTabsScroll: { flexGrow: 0, flexShrink: 0, height: 52 },
  pillTabs: { gap: 8, paddingHorizontal: gutter, alignItems: 'center' },
  pillTab: { height: 38, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
  pillTabIcon: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 8 },
  pillTabsFill: { flexDirection: 'row', gap: 6, height: 52, alignItems: 'center', paddingHorizontal: gutter, maxWidth: 600, width: '100%', alignSelf: 'center' },
  textTabsScroll: { flexGrow: 0, flexShrink: 0, height: 40 },
  textTabs: { gap: 22, paddingHorizontal: gutter, alignItems: 'center' },
  textTab: { alignItems: 'center', gap: 4, paddingTop: 4 },
  textTabIconed: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textTabDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: gutter, paddingTop: 10, paddingBottom: 10 },
  sectionLabel: { minWidth: 26, height: 26, paddingHorizontal: 8, borderRadius: 13, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: gutter, paddingTop: 22, paddingBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6, minHeight: 52 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  utabsScroll: { flexGrow: 0, flexShrink: 0, height: 44, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  utabsInner: { gap: 20, paddingHorizontal: gutter },
  utab: { justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent', height: 44 },
  utabOn: { borderBottomColor: colors.yellow },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 52 },
  listLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  group: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  groupTitle: { letterSpacing: 0.6, paddingHorizontal: 4, paddingBottom: 8 },
  field: { outlineWidth: 0, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontSize: 15, fontFamily: fonts.regular },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 12 },
  grab: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, alignSelf: 'center', marginBottom: 4 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 48, paddingHorizontal: gutter },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
}));
