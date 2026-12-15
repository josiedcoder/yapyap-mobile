import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Txt } from '@/components/ui';

/** The y from Bricolage Grotesque ExtraBold, as an outline (assets/brand/icon.svg). */
const Y =
  'M421.4 821.8L421.4 821.8Q391.0 821.8 359.0 816.5Q327.1 811.2 298.6 800.9Q270.1 790.7 249.6 774.0L249.6 774.0L279.2 665.3Q305.8 690.4 343.5 702.5Q381.1 714.7 416.0 714.7L416.0 714.7Q456.3 714.7 482.5 699.1Q508.8 683.5 522.8 651.2Q536.9 618.9 539.2 571.0L539.2 571.0L543.0 504.9L524.7 504.9Q517.9 554.3 500.8 585.5Q483.7 616.6 457.5 631.5Q431.2 646.3 395.5 646.3L395.5 646.3Q351.4 646.3 321.8 624.2Q292.2 602.2 277.3 557.7Q262.5 513.3 262.5 447.2L262.5 447.2L262.5 280.7L385.6 280.7L385.6 416.8Q385.6 486.7 399.7 516.7Q413.8 546.7 444.2 546.7L444.2 546.7Q460.1 546.7 473.0 537.6Q486.0 528.5 495.1 511.8Q504.2 495.0 509.1 471.1Q514.1 447.2 514.1 417.5L514.1 417.5L514.1 280.7L636.4 280.7L636.4 575.6Q636.4 623.5 627.7 663Q619.0 702.5 601.9 732.2Q584.8 761.8 558.9 781.9Q533.1 802.1 498.9 812.0Q464.7 821.8 421.4 821.8Z';

/** The app icon in small: a lowercase y with a red live dot, on a yellow tile. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Rect width={1024} height={1024} rx={230} fill="#FFD21F" />
      <Path d={Y} fill="#121212" />
      <Circle cx={679} cy={300} r={96} fill="#FF3B4E" />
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
