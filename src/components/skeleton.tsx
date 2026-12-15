import { useEffect, type ReactNode } from 'react';
import { Animated, Easing, useWindowDimensions, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { useColors } from '@/lib/theme';
import { gutter, radius } from '@/theme';

/**
 * Grey shapes where content will be, shown only while a screen loads for the first time.
 * Kept quiet on purpose: a slow, shallow pulse, no shimmer sweep.
 */

// One pulse shared by every bone on screen, so they breathe together.
const pulse = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

function usePulse() {
  useEffect(() => {
    users += 1;
    if (!loop) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      );
      loop.start();
    }
    return () => {
      users -= 1;
      if (!users && loop) {
        loop.stop();
        loop = null;
      }
    };
  }, []);
  return pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });
}

export function Bone({ w = '100%', h = 12, r = 6, style }: { w?: DimensionValue; h?: DimensionValue; r?: number; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const opacity = usePulse();
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: colors.surface, opacity }, style]} />;
}

/** Wraps a skeleton so screen readers hear "Loading" once instead of nothing. */
function Loading({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityLabel="Loading" accessibilityRole="progressbar" style={style}>
      {children}
    </View>
  );
}

/** Rows of avatar + two lines: chats, people lists, notifications. */
export function ListSkeleton({ rows = 7, square, style }: { rows?: number; square?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Loading style={[{ paddingHorizontal: gutter, paddingTop: 8, gap: 18 }, style]}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Bone w={square ? 56 : 46} h={square ? 56 : 46} r={square ? radius.md : 23} />
          <View style={{ flex: 1, gap: 8 }}>
            <Bone w={`${55 - ((i * 13) % 25)}%`} h={12} />
            <Bone w={`${80 - ((i * 17) % 30)}%`} h={10} />
          </View>
        </View>
      ))}
    </Loading>
  );
}

/** Tiles in columns. `ragged` staggers heights like the home feed. */
export function GridSkeleton({ columns = 2, count = 6, aspect = 1.3, ragged, style }: { columns?: number; count?: number; aspect?: number; ragged?: boolean; style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const gap = 8;
  const tile = (width - gutter * 2 - gap * (columns - 1)) / columns;
  const cols = Array.from({ length: columns }, (_, c) => Array.from({ length: Math.ceil(count / columns) }, (_, i) => i * columns + c).filter((n) => n < count));
  return (
    <Loading style={[{ flexDirection: 'row', gap, paddingHorizontal: gutter }, style]}>
      {cols.map((col, c) => (
        <View key={c} style={{ flex: 1, gap }}>
          {col.map((n) => (
            <Bone key={n} h={tile * (ragged ? (n % 3 === (c ? 0 : 1) ? aspect * 0.78 : aspect) : aspect)} r={radius.md} />
          ))}
        </View>
      ))}
    </Loading>
  );
}

/** Big cards with a picture and two lines under it: events, houses, tickets. */
export function CardSkeleton({ count = 3, style }: { count?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Loading style={[{ paddingHorizontal: gutter, gap: 22 }, style]}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ gap: 10 }}>
          <Bone h={150} r={radius.md} />
          <Bone w="60%" h={14} />
          <Bone w="40%" h={10} />
        </View>
      ))}
    </Loading>
  );
}

/** A big picture up top, then a title and text: profiles, events, houses. */
export function DetailSkeleton({ cover = 380, style }: { cover?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Loading style={[{ flex: 1 }, style]}>
      <Bone h={cover} r={0} />
      <View style={{ padding: gutter, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Bone w={110} h={30} r={15} />
          <Bone w={90} h={30} r={15} />
        </View>
        <Bone w="90%" h={12} />
        <Bone w="70%" h={12} />
        <Bone h={72} r={radius.md} style={{ marginTop: 8 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Bone w="48%" h={44} r={22} style={{ flex: 1 }} />
          <Bone w="48%" h={44} r={22} style={{ flex: 1 }} />
        </View>
      </View>
    </Loading>
  );
}

/** Chat bubbles, alternating sides. */
export function ChatSkeleton() {
  const widths = ['55%', '40%', '62%', '35%', '50%', '45%'] as const;
  return (
    <Loading style={{ flex: 1, justifyContent: 'flex-end', padding: gutter, gap: 10 }}>
      {widths.map((w, i) => (
        <Bone key={i} w={w} h={i % 3 === 2 ? 52 : 36} r={18} style={{ alignSelf: i % 2 ? 'flex-end' : 'flex-start' }} />
      ))}
    </Loading>
  );
}

/** The wallet: a balance card and a few rows. */
export function WalletSkeleton() {
  return (
    <Loading style={{ padding: gutter, gap: 14 }}>
      <Bone h={150} r={radius.md} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => (
          <Bone key={i} h={86} r={radius.md} style={{ flex: 1 }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[0, 1, 2].map((i) => (
          <Bone key={i} h={86} r={radius.md} style={{ flex: 1 }} />
        ))}
      </View>
      <Bone w="35%" h={14} style={{ marginTop: 8 }} />
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Bone w="50%" h={12} />
          <Bone w={50} h={12} />
        </View>
      ))}
    </Loading>
  );
}

/** Setting rows: label on the left, a switch on the right. */
export function SettingsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Loading style={{ gap: 20, paddingVertical: 8 }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 7 }}>
            <Bone w={`${45 + ((i * 11) % 20)}%`} h={12} />
            <Bone w="70%" h={10} />
          </View>
          <Bone w={46} h={28} r={14} />
        </View>
      ))}
    </Loading>
  );
}
