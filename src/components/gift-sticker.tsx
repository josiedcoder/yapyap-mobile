import { useEffect, useId } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { BIG_GIFTS, giftEmoji } from '@/lib/types';

const GOLD = '#FFD21F';

/** How each gift moves while it sits in a chat. */
type Motion = 'float' | 'sway' | 'clap' | 'flicker' | 'beat' | 'drum' | 'rumble' | 'drive' | 'roar' | 'fly' | 'shine' | 'bob';
const MOTION: Record<string, Motion> = {
  rose: 'sway',
  clap: 'clap',
  mic: 'sway',
  fire: 'flicker',
  crown: 'float',
  drum: 'drum',
  rocket: 'rumble',
  car: 'drive',
  lion: 'roar',
  jet: 'fly',
  palace: 'float',
  goldheart: 'beat',
  diamond: 'shine',
};
/** One loop of each motion, in ms. */
const LOOP: Record<Motion, number> = { float: 2600, sway: 2200, clap: 900, flicker: 700, beat: 1200, drum: 700, rumble: 1600, drive: 2000, roar: 2400, fly: 3000, shine: 2400, bob: 1800 };
/** Gifts that glow and twinkle as well as move. */
const SPARKLY = new Set([...BIG_GIFTS, 'goldheart', 'diamond', 'fire']);

/**
 * A gift as a sticker in a chat: the gift on its own, no bubble, moving in its own way (the
 * crown floats under spinning light, the rose sways, the rocket rumbles). Bigger gifts also
 * glow and twinkle.
 */
export function GiftSticker({ id, size = 64 }: { id: string; size?: number }) {
  const motion = MOTION[id] ?? 'bob';
  const sparkly = SPARKLY.has(id);
  const big = BIG_GIFTS.has(id);
  const box = Math.round(size * 1.9);
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: LOOP[motion], easing: Easing.linear }), -1);
  }, [motion, t]);
  const style = useAnimatedStyle(() => {
    const s = Math.sin(t.value * Math.PI * 2);
    const c = Math.cos(t.value * Math.PI * 2);
    switch (motion) {
      case 'float':
        return { transform: [{ translateY: -6 * s }, { rotate: `${6 * c}deg` }, { scale: 1 + 0.04 * s }] };
      case 'sway':
        return { transformOrigin: 'bottom', transform: [{ rotate: `${12 * s}deg` }] };
      case 'clap': {
        const k = Math.abs(Math.sin(t.value * Math.PI * 2));
        return { transform: [{ scale: 1 - 0.14 * k }, { rotate: `${-4 * k}deg` }] };
      }
      case 'flicker':
        return { transformOrigin: 'bottom', transform: [{ scaleY: 1 + 0.1 * Math.abs(s) }, { scaleX: 1 - 0.04 * Math.abs(s) }, { skewX: `${5 * c}deg` }] };
      case 'beat': {
        // Lub-dub, then rest.
        const p = t.value;
        const k = p < 0.12 ? p / 0.12 : p < 0.24 ? 1 - (p - 0.12) / 0.12 : p < 0.36 ? (p - 0.24) / 0.12 * 0.7 : p < 0.48 ? 0.7 - (p - 0.36) / 0.12 * 0.7 : 0;
        return { transform: [{ scale: 1 + 0.16 * k }] };
      }
      case 'drum': {
        const k = Math.abs(s);
        return { transformOrigin: 'bottom', transform: [{ translateY: -8 * k }, { scaleY: 0.92 + 0.08 * k }, { scaleX: 1.06 - 0.06 * k }] };
      }
      case 'rumble': {
        // A shake on the pad, then a short hop up.
        const jitter = Math.sin(t.value * Math.PI * 40) * (t.value < 0.5 ? 2 : 0.4);
        const hop = t.value > 0.5 ? Math.sin((t.value - 0.5) * Math.PI * 2) : 0;
        return { transform: [{ translateX: jitter }, { translateY: -12 * Math.max(0, hop) }, { rotate: '-8deg' }] };
      }
      case 'drive':
        return { transform: [{ translateX: 8 * s }, { translateY: -2 * Math.abs(Math.sin(t.value * Math.PI * 8)) }, { rotate: `${-3 * c}deg` }] };
      case 'roar': {
        const roar = t.value > 0.7 && t.value < 0.85 ? Math.sin((t.value - 0.7) * Math.PI * 40) : 0;
        return { transform: [{ scale: 1 + 0.05 * s + (roar ? 0.06 : 0) }, { rotate: `${3 * roar}deg` }] };
      }
      case 'fly':
        return { transform: [{ translateX: 6 * s }, { translateY: -6 * c }, { rotate: `${-10 + 6 * s}deg` }] };
      case 'shine':
        return { transform: [{ rotateY: `${t.value * 360}deg` }, { translateY: -4 * s }] };
      default:
        return { transform: [{ translateY: -5 * s }, { rotate: `${5 * c}deg` }] };
    }
  });
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {sparkly && <Halo size={box} t={t} spin={big} />}
      {sparkly &&
        SPARKS.map((p, i) => <Twinkle key={i} x={p.x * box} y={p.y * box} size={p.s * size} delay={i * 350} />)}
      <Animated.View style={style}>
        <Text style={{ fontSize: size, lineHeight: size * 1.2, textAlign: 'center' }} allowFontScaling={false}>
          {giftEmoji[id] ?? '🎁'}
        </Text>
      </Animated.View>
    </View>
  );
}

const SPARKS = [
  { x: 0.18, y: 0.22, s: 0.26 },
  { x: 0.84, y: 0.3, s: 0.2 },
  { x: 0.78, y: 0.8, s: 0.24 },
  { x: 0.14, y: 0.74, s: 0.18 },
];

/** A soft glow behind the gift; for big gifts, light rays turn slowly through it. */
function Halo({ size, t, spin }: { size: number; t: SharedValue<number>; spin: boolean }) {
  const gid = `halo${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const turn = useSharedValue(0);
  useEffect(() => {
    if (spin) turn.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1);
  }, [spin, turn]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.75 + 0.25 * Math.sin(t.value * Math.PI * 2),
    transform: [{ rotate: `${turn.value}deg` }],
  }));
  const r = size / 2;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI * 2) / 12;
    const w = 0.1;
    return `M${r} ${r} L${r + r * Math.cos(a - w)} ${r + r * Math.sin(a - w)} L${r + r * Math.cos(a + w)} ${r + r * Math.sin(a + w)} Z`;
  }).join(' ');
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gid} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={GOLD} stopOpacity={0.45} />
            <Stop offset="0.55" stopColor={GOLD} stopOpacity={0.12} />
            <Stop offset="1" stopColor={GOLD} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {spin && <Path d={rays} fill={`url(#${gid})`} />}
        <Path d={`M0 ${r} a${r} ${r} 0 1 0 ${size} 0 a${r} ${r} 0 1 0 ${-size} 0`} fill={`url(#${gid})`} />
      </Svg>
    </Animated.View>
  );
}

/** A little star that fades in, glints and fades out, over and over. */
function Twinkle({ x, y, size, delay }: { x: number; y: number; size: number; delay: number }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 700 }), withTiming(0, { duration: 600 })), -1));
  }, [delay, k]);
  const style = useAnimatedStyle(() => ({ opacity: k.value, transform: [{ scale: 0.4 + 0.8 * k.value }, { rotate: `${45 * k.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={{ fontSize: size, lineHeight: size * 1.2, color: GOLD }} allowFontScaling={false}>
        ✦
      </Text>
    </Animated.View>
  );
}
