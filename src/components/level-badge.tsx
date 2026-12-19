import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon, type IconName } from '@/components/icon';
import { Txt } from '@/components/ui';

// A person's level as a small badge, coloured by tier as on Bigo: grey, then green, blue,
// purple, orange, and gold with a crown from level 50.

type Tier = { from: number; colors: [string, string]; text: string; icon: IconName };

const TIERS: Tier[] = [
  { from: 50, colors: ['#FFE27A', '#E6A100'], text: '#2A1A00', icon: 'crown' },
  { from: 40, colors: ['#FFB36B', '#F0641E'], text: '#fff', icon: 'flame' },
  { from: 30, colors: ['#C79BFF', '#7B3FF2'], text: '#fff', icon: 'sparkle' },
  { from: 20, colors: ['#7CC4FF', '#2F7FE0'], text: '#fff', icon: 'star' },
  { from: 10, colors: ['#6FE7B4', '#1FAE74'], text: '#06281A', icon: 'star' },
  { from: 1, colors: ['#AEB6C6', '#6E7891'], text: '#fff', icon: 'star' },
];

export const tierOf = (level: number) => TIERS.find((t) => level >= t.from) ?? TIERS[TIERS.length - 1]!;

export function LevelBadge({ level, size = 'sm' }: { level: number; size?: 'sm' | 'md' }) {
  if (!level) return null;
  const t = tierOf(level);
  const big = size === 'md';
  return (
    <LinearGradient
      colors={t.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      accessibilityLabel={`Level ${level}`}
      style={[styles.badge, big && styles.big]}>
      <Icon name={t.icon} size={big ? 12 : 10} color={t.text} />
      <Txt size={big ? 12 : 10} weight="extrabold" color={t.text}>
        {`Lv ${level}`}
      </Txt>
    </LinearGradient>
  );
}

export const BONUS_COLOR = '#3DDC97';

/** A bonus coin: mint, so it reads apart from the yellow coins people buy. */
export function BonusCoin({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={12} fill={BONUS_COLOR} />
      <Circle cx={12} cy={12} r={8.6} fill="none" stroke="#0B3B27" strokeOpacity={0.35} strokeWidth={1.2} />
      <Path d="M12 6.8l1.5 3.3 3.6.4-2.7 2.4.8 3.5-3.2-1.9-3.2 1.9.8-3.5-2.7-2.4 3.6-.4z" fill="#0B3B27" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 18, borderRadius: 9, alignSelf: 'flex-start' },
  big: { height: 22, borderRadius: 11, paddingHorizontal: 8, gap: 4 },
});
