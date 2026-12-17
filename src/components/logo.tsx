import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Txt } from '@/components/ui';

/** The smile, on a 100-unit square (assets/brand/icon.svg). */
export const SMILE = 'M22 50 Q50 86 78 50';
export const DOT = { cx: 50, cy: 30, r: 11 };
export const brand = { yellow: '#FFD21F', ink: '#121212', red: '#FF3B4E' };

/** The app icon in small: a red live dot over a smile, on a yellow tile. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect width={100} height={100} rx={22.5} fill={brand.yellow} />
      <Circle cx={DOT.cx} cy={DOT.cy} r={DOT.r} fill={brand.red} />
      <Path d={SMILE} fill="none" stroke={brand.ink} strokeWidth={13} strokeLinecap="round" />
    </Svg>
  );
}

/** Mark and name, as in headers. */
export function Logo({ size = 30, text = 24, color }: { size?: number; text?: number; color?: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="YapLive" style={{ flexDirection: 'row', alignItems: 'center', gap: Math.round(size * 0.3) }}>
      <LogoMark size={size} />
      <Txt size={text} weight="displayHeavy" color={color} style={{ letterSpacing: -text * 0.03 }}>
        YapLive
      </Txt>
    </View>
  );
}
