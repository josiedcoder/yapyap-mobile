import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { PersonAvatar, Txt } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { t, useLanguage } from '@/lib/i18n';
import { GiftVideo } from '@/components/gift-video';
import { giftClip } from '@/lib/gift-clips';
import { playSound, soundEnabled, type SoundName } from '@/lib/sound';
import { giftEmoji, type Person } from '@/lib/types';

/**
 * Full-screen animations for big gifts, each with its own sound. Everyone in the
 * live sees and hears them. A gift with video art from the server plays its clip
 * (saved on the phone ahead of time); the rest are drawn with emoji, shapes and
 * particles, which also stand in while a clip isn't saved yet.
 */

export type GiftShow = { key: string; gift: { id: string; name: string }; from: Person | null; count: number };

const LENGTH: Record<string, number> = { crown: 3200, drum: 3000, rocket: 3600, car: 3500, lion: 4300, jet: 3700, palace: 5200 };
const VOLUME: Record<string, number> = { car: 0.7, rocket: 0.85, jet: 0.85 };
const GOLD = '#FFC93C';

/** Plays one big gift. Give it the next one when `onDone` fires; a new key starts a new show. */
export function GiftFX({ show, onDone, sound = true }: { show: GiftShow | null; onDone: () => void; sound?: boolean }) {
  if (!show) return null;
  return <Show key={show.key} show={show} onDone={onDone} sound={sound} />;
}

function Show({ show, onDone, sound }: { show: GiftShow; onDone: () => void; sound: boolean }) {
  // A gift with video art plays the clip; if the clip won't play, the drawn animation.
  const [clip, setClip] = useState(() => giftClip(show.gift.id));
  if (clip) return <VideoShow show={show} uri={clip} onDone={onDone} sound={sound} onFail={() => setClip(null)} />;
  return <DrawnShow show={show} onDone={onDone} sound={sound} />;
}

/** How long the banner stays for a video gift; the clip itself decides when the show ends. */
const VIDEO_BANNER_MS = 4000;

function VideoShow({ show, uri, onDone, sound, onFail }: { show: GiftShow; uri: string; onDone: () => void; sound: boolean; onFail: () => void }) {
  useEffect(() => {
    haptics.success();
  }, []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityLiveRegion="polite" accessibilityLabel={`${show.from?.name ?? 'Someone'} sent ${show.gift.name}`}>
      <GiftVideo uri={uri} muted={!sound || !soundEnabled()} onEnd={onDone} onFail={onFail} />
      <Banner show={show} total={VIDEO_BANNER_MS} />
    </View>
  );
}

function DrawnShow({ show, onDone, sound }: { show: GiftShow; onDone: () => void; sound: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const id = show.gift.id;
  const total = LENGTH[id] ?? 3000;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  const fade = useSharedValue(0);
  useEffect(() => {
    if (sound) playSound(`gift-${id}` as SoundName, VOLUME[id] ?? 1);
    haptics.success();
    fade.value = withSequence(withTiming(1, { duration: 280 }), withDelay(total - 760, withTiming(0, { duration: 480 })));
    const t = setTimeout(() => done.current(), total);
    return () => clearTimeout(t);
  }, [fade, id, sound, total]);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  const Scene = scenes[id];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityLiveRegion="polite" accessibilityLabel={`${show.from?.name ?? 'Someone'} sent ${show.gift.name}`}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, fadeStyle]} />
      <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]}>{Scene ? <Scene W={W} H={H} total={total} /> : <Plain W={W} H={H} emoji={giftEmoji[id] ?? '🎁'} />}</Animated.View>
      <Banner show={show} total={total} />
    </View>
  );
}

type SceneProps = { W: number; H: number; total: number };

/* ---------- building blocks ---------- */

/** A box centred on a point, for heroes. */
function At({ x, y, size, children }: { x: number; y: number; size: number; children: ReactNode }) {
  return <View style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

function Emoji({ char, size }: { char: string; size: number }) {
  return (
    <Text style={{ fontSize: size, lineHeight: size * 1.2, textAlign: 'center' }} allowFontScaling={false}>
      {char}
    </Text>
  );
}

/** Spinning light rays that fade towards the edge. */
function Rays({ x, y, size, color = GOLD, delay = 0, speed = 9000, reverse, strength = 0.5 }: { x: number; y: number; size: number; color?: string; delay?: number; speed?: number; reverse?: boolean; strength?: number }) {
  const gid = `rays${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const spin = useSharedValue(0);
  const show = useSharedValue(0);
  useEffect(() => {
    show.value = withDelay(delay, withTiming(1, { duration: 600 }));
    spin.value = withRepeat(withTiming(reverse ? -360 : 360, { duration: speed, easing: Easing.linear }), -1);
  }, [delay, reverse, show, speed, spin]);
  const style = useAnimatedStyle(() => ({ opacity: show.value, transform: [{ rotate: `${spin.value}deg` }, { scale: 0.6 + 0.4 * show.value }] }));
  const r = size / 2;
  const wedges = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI * 2) / 16;
    const w = 0.09;
    return `M${r} ${r} L${r + r * Math.cos(a - w)} ${r + r * Math.sin(a - w)} L${r + r * Math.cos(a + w)} ${r + r * Math.sin(a + w)} Z`;
  }).join(' ');
  return (
    <Animated.View style={[{ position: 'absolute', left: x - r, top: y - r, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gid} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={strength} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d={wedges} fill={`url(#${gid})`} />
      </Svg>
    </Animated.View>
  );
}

/** A soft glow that breathes. */
function Glow({ x, y, size, color = GOLD, delay = 0 }: { x: number; y: number; size: number; color?: string; delay?: number }) {
  const gid = `glow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withSequence(withTiming(1, { duration: 500 }), withRepeat(withTiming(0.75, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.7 + 0.3 * v.value }] }));
  const r = size / 2;
  return (
    <Animated.View style={[{ position: 'absolute', left: x - r, top: y - r, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gid} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.75} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.25} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${gid})`} />
      </Svg>
    </Animated.View>
  );
}

/** `long` makes a streak that long instead of a dot. */
type Bit = { x: number; y: number; dx: number; dy: number; delay: number; duration: number; size: number; char?: string; color?: string; fall?: number; spin?: number; grow?: number; long?: number };

/** One flying bit: a dot or an emoji that moves, fades and (optionally) falls. */
function Particle({ x, y, dx, dy, delay, duration, size, char, color, fall = 0, spin = 0, grow = 0.8, long }: Bit) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [delay, duration, p]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.05, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateX: dx * p.value }, { translateY: dy * p.value + fall * p.value * p.value }, { scale: interpolate(p.value, [0, 0.2, 1], [0.3, 1, grow]) }, { rotate: `${spin * p.value}deg` }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - (long ?? size) / 2, top: y - size / 2, width: long ?? size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {char ? <Emoji char={char} size={size * 0.8} /> : <View style={{ width: long ?? size, height: size, borderRadius: size / 2, backgroundColor: color }} />}
    </Animated.View>
  );
}

function Bits({ make }: { make: () => Bit[] }) {
  const [bits] = useState(make);
  return (
    <>
      {bits.map((b, i) => (
        <Particle key={i} {...b} />
      ))}
    </>
  );
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** Bits flying out from a point in every direction. */
const burst = (x: number, y: number, o: { count: number; delay: number; reach: number; size: [number, number]; chars?: string[]; colors?: string[]; fall?: number; duration?: number }): Bit[] =>
  Array.from({ length: o.count }, (_, i) => {
    const a = (i / o.count) * Math.PI * 2 + rand(-0.2, 0.2);
    const d = o.reach * rand(0.55, 1);
    return {
      x,
      y,
      dx: Math.cos(a) * d,
      dy: Math.sin(a) * d,
      delay: o.delay + rand(0, 120),
      duration: o.duration ?? rand(900, 1300),
      size: rand(...o.size),
      char: o.chars ? pick(o.chars) : undefined,
      color: o.colors ? pick(o.colors) : undefined,
      fall: o.fall ?? 0,
      spin: rand(-180, 180),
    };
  });

/** Bits drifting up from below, like embers. */
const rise = (W: number, H: number, o: { count: number; from: number; to: number; chars?: string[]; colors?: string[]; size: [number, number] }): Bit[] =>
  Array.from({ length: o.count }, () => ({
    x: rand(W * 0.1, W * 0.9),
    y: H * rand(0.6, 0.9),
    dx: rand(-30, 30),
    dy: -H * rand(0.3, 0.55),
    delay: rand(o.from, o.to),
    duration: rand(1400, 2200),
    size: rand(...o.size),
    char: o.chars ? pick(o.chars) : undefined,
    color: o.colors ? pick(o.colors) : undefined,
    grow: 0.6,
  }));

/** Bits falling from the top, like rain. */
const rain = (W: number, H: number, o: { count: number; from: number; to: number; chars: string[]; size: [number, number] }): Bit[] =>
  Array.from({ length: o.count }, () => ({
    x: rand(W * 0.05, W * 0.95),
    y: -30,
    dx: rand(-20, 20),
    dy: H * rand(0.7, 1.05),
    delay: rand(o.from, o.to),
    duration: rand(1300, 1900),
    size: rand(...o.size),
    char: pick(o.chars),
    spin: rand(-240, 240),
    grow: 1,
  }));

/** Gold rings that ripple out at set times. */
function Ripples({ x, y, at, size, color = GOLD }: { x: number; y: number; at: number[]; size: number; color?: string }) {
  return (
    <>
      {at.map((ms, i) => (
        <Ring key={i} x={x} y={y} delay={ms} size={size} color={color} />
      ))}
    </>
  );
}

function Ring({ x, y, delay, size, color }: { x: number; y: number; delay: number; size: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 800, easing: Easing.out(Easing.quad) }));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.02, 1], [0, 0.8, 0]), transform: [{ scale: 0.4 + 1.8 * p.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, borderWidth: 4, borderColor: color }, style]} />;
}

/** Big gold words under the hero. */
function Title({ text, y, delay }: { text: string; y: number; delay: number }) {
  const lang = useLanguage();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withSpring(1, { damping: 12, stiffness: 140 }));
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value), transform: [{ scale: 0.6 + 0.4 * p.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: y, alignItems: 'center' }, style]}>
      <Text allowFontScaling={false} style={styles.title}>
        {t(text, lang)}
      </Text>
    </Animated.View>
  );
}

/** Who sent it, sliding in at the top. */
function Banner({ show, total }: { show: GiftShow; total: number }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const x = useSharedValue(-width);
  useEffect(() => {
    x.value = withSequence(withSpring(0, { damping: 16, stiffness: 130 }), withDelay(total - 900, withTiming(-width, { duration: 380, easing: Easing.in(Easing.quad) })));
  }, [total, width, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Animated.View style={[styles.banner, { top: insets.top + 124 }, style]}>
      <LinearGradient colors={['#FFB800', '#FF5A36']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.bannerInner}>
        {show.from && <PersonAvatar person={show.from} size={34} ring="#fff" />}
        <View style={{ flexShrink: 1 }}>
          <Txt size={14} weight="bold" color="#fff" numberOfLines={1}>
            {show.from?.name ?? 'Someone'}
          </Txt>
          <Txt size={12} weight="semibold" color="rgba(255,255,255,0.92)" numberOfLines={1}>
            sent {show.gift.name}
            {show.count > 1 ? ` ×${show.count}` : ''}
          </Txt>
        </View>
        <Emoji char={giftEmoji[show.gift.id] ?? '🎁'} size={28} />
      </LinearGradient>
    </Animated.View>
  );
}

type Hero = { x: SharedValue<number>; y: SharedValue<number>; s: SharedValue<number>; r: SharedValue<number> };

/** A hero's position, size and turn, moved by `script` once when the scene starts. */
function useHero(init: { x?: number; y?: number; s?: number; r?: number }, script: (h: Hero) => void) {
  const x = useSharedValue(init.x ?? 0);
  const y = useSharedValue(init.y ?? 0);
  const s = useSharedValue(init.s ?? 1);
  const r = useSharedValue(init.r ?? 0);
  const run = useRef(script);
  useEffect(() => {
    run.current({ x, y, s, r });
  }, [r, s, x, y]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: s.value }, { rotate: `${r.value}deg` }] }));
}

/** A shake for the whole scene, started after `delay`. */
function useShake(delay: number, amount: number, times: number) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withSequence(...Array.from({ length: times }, (_, i) => withTiming(i % 2 ? amount : -amount, { duration: 45 })), withTiming(0, { duration: 60 })));
  }, [amount, delay, times, v]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: v.value }, { translateY: v.value * 0.5 }] }));
}

/* ---------- the scenes ---------- */

function Plain({ W, H, emoji }: { W: number; H: number; emoji: string }) {
  const hero = useHero({ s: 0.2 }, (h) => {
    h.s.value = withSpring(1, { damping: 9 });
  });
  return (
    <At x={W / 2} y={H * 0.42} size={220}>
      <Animated.View style={hero}>
        <Emoji char={emoji} size={120} />
      </Animated.View>
    </At>
  );
}

function Crown({ W, H }: SceneProps) {
  const cx = W / 2;
  const cy = H * 0.42;
  const hero = useHero({ y: -H * 0.6 }, (h) => {
    h.y.value = withDelay(120, withSpring(0, { damping: 9, stiffness: 90 }));
    h.r.value = withDelay(400, withSequence(withTiming(-12, { duration: 180 }), withTiming(9, { duration: 240 }), withTiming(-5, { duration: 220 }), withTiming(0, { duration: 220 })));
  });
  return (
    <>
      <Rays x={cx} y={cy} size={W * 1.5} delay={300} />
      <Glow x={cx} y={cy} size={W * 0.9} delay={300} />
      <At x={cx} y={cy} size={240}>
        <Animated.View style={hero}>
          <Emoji char="👑" size={150} />
        </Animated.View>
      </At>
      <Bits make={() => burst(cx, cy, { count: 22, delay: 650, reach: W * 0.55, size: [16, 30], chars: ['✨', '⭐️', '💛'] })} />
    </>
  );
}

const BEATS = [0, 220, 440, 620, 820, 1000, 1120, 1300, 1620];
// Each beat: a quick swell and settle, waiting out the gap since the last one.
const DRUM_STEPS = BEATS.map((ms, i) => ({ wait: i ? Math.max(0, ms - BEATS[i - 1]! - 200) : 0 }));

function Drum({ W, H }: SceneProps) {
  const cx = W / 2;
  const cy = H * 0.44;
  const hero = useHero({ s: 0.3 }, (h) => {
    h.s.value = withSequence(withTiming(1, { duration: 1 }), ...DRUM_STEPS.flatMap((b) => [withDelay(b.wait, withTiming(1.22, { duration: 70 })), withTiming(1, { duration: 130 })]));
  });
  return (
    <>
      <Glow x={cx} y={cy} size={W * 0.9} color="#FF8A3D" />
      <Ripples x={cx} y={cy} at={BEATS} size={170} color="#FFB347" />
      <At x={cx} y={cy} size={240}>
        <Animated.View style={hero}>
          <Emoji char="🪘" size={140} />
        </Animated.View>
      </At>
      <Bits make={() => rise(W, H, { count: 14, from: 100, to: 1800, chars: ['🎵', '🎶', '✨'], size: [22, 34] })} />
    </>
  );
}

function Rocket({ W, H }: SceneProps) {
  const cx = W / 2;
  const hero = useHero({ y: H * 0.18 }, (h) => {
    h.y.value = withSequence(withTiming(H * 0.15, { duration: 900 }), withTiming(-H * 1.0, { duration: 1100, easing: Easing.in(Easing.cubic) }));
  });
  const shake = useShake(100, 4, 18);
  const flame = useSharedValue(1);
  useEffect(() => {
    flame.value = withRepeat(withSequence(withTiming(1.25, { duration: 90 }), withTiming(0.85, { duration: 90 })), -1);
  }, [flame]);
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ rotate: '180deg' }, { scaleY: flame.value }] }));
  return (
    <>
      <Glow x={cx} y={H * 0.78} size={W * 0.8} color="#FF7A2F" />
      <Bits
        make={() =>
          Array.from({ length: 26 }, (_, i) => ({
            x: cx + rand(-30, 30),
            y: H * 0.82,
            dx: rand(-W * 0.4, W * 0.4),
            dy: rand(-40, 40),
            delay: i * 60,
            duration: rand(1100, 1600),
            size: rand(50, 90),
            color: 'rgba(220,220,230,0.55)',
            grow: 2.2,
          }))
        }
      />
      <Animated.View style={[StyleSheet.absoluteFill, shake]}>
        <At x={cx} y={H * 0.5} size={260}>
          <Animated.View style={[hero, { alignItems: 'center' }]}>
            <View style={{ transform: [{ rotate: '-45deg' }] }}>
              <Emoji char="🚀" size={120} />
            </View>
            <Animated.View style={[{ marginTop: -26 }, flameStyle]}>
              <Emoji char="🔥" size={60} />
            </Animated.View>
          </Animated.View>
        </At>
      </Animated.View>
      <Bits make={() => burst(cx, H * 0.2, { count: 30, delay: 2000, reach: W * 0.5, size: [8, 14], colors: ['#FFD54A', '#FF5A8A', '#5AD8FF', '#B7FF5A'], fall: 90 })} />
      <Bits make={() => burst(cx, H * 0.2, { count: 10, delay: 2050, reach: W * 0.35, size: [20, 30], chars: ['✨', '⭐️'] })} />
    </>
  );
}

function Car({ W, H }: SceneProps) {
  const cy = H * 0.5;
  const hero = useHero({ x: W }, (h) => {
    h.x.value = withSequence(withTiming(0, { duration: 900, easing: Easing.out(Easing.cubic) }), withDelay(950, withTiming(-W * 1.3, { duration: 650, easing: Easing.in(Easing.quad) })));
    h.y.value = withDelay(900, withSequence(withTiming(-6, { duration: 120 }), withTiming(0, { duration: 160 }), withTiming(-4, { duration: 120 }), withTiming(0, { duration: 140 })));
    h.r.value = withSequence(withTiming(0, { duration: 850 }), withTiming(4, { duration: 120 }), withTiming(0, { duration: 180 }), withDelay(600, withTiming(-3, { duration: 200 })));
  });
  return (
    <>
      <Glow x={W / 2} y={cy} size={W} color="#FF3B4E" delay={300} />
      <SpeedLines W={W} y={cy} from={0} to={800} />
      <SpeedLines W={W} y={cy} from={1850} to={2500} />
      <At x={W / 2} y={cy} size={300}>
        <Animated.View style={hero}>
          <Emoji char="🏎️" size={140} />
        </Animated.View>
      </At>
      <Bits
        make={() =>
          Array.from({ length: 12 }, (_, i) => ({
            x: W / 2 + 70,
            y: cy + 50,
            dx: rand(40, 160),
            dy: rand(-50, 0),
            delay: 1850 + i * 40,
            duration: rand(700, 1000),
            size: rand(30, 60),
            color: 'rgba(200,200,200,0.45)',
            grow: 2,
          }))
        }
      />
      <Bits make={() => burst(W / 2, cy, { count: 14, delay: 900, reach: W * 0.45, size: [16, 26], chars: ['✨', '💨'] })} />
    </>
  );
}

function SpeedLines({ W, y, from, to }: { W: number; y: number; from: number; to: number }) {
  return (
    <Bits
      make={() =>
        Array.from({ length: 14 }, () => {
          const long = rand(60, 170);
          return { x: W + long, y: y + rand(-110, 110), dx: -W * 1.6, dy: 0, delay: rand(from, to), duration: rand(380, 560), size: 3, long, color: 'rgba(255,255,255,0.75)', grow: 1 };
        })
      }
    />
  );
}

function Lion({ W, H }: SceneProps) {
  const cx = W / 2;
  const cy = H * 0.42;
  const hero = useHero({ y: 140, s: 0.25 }, (h) => {
    h.y.value = withSpring(0, { damping: 11, stiffness: 120 });
    h.s.value = withSequence(withSpring(1, { damping: 10, stiffness: 120 }), withDelay(150, withTiming(1.18, { duration: 160 })), withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) }));
  });
  const crown = useHero({ y: -H * 0.5 }, (h) => {
    h.y.value = withDelay(1500, withSpring(0, { damping: 10, stiffness: 120 }));
  });
  const shake = useShake(350, 7, 20);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, shake]}>
      <Rays x={cx} y={cy} size={W * 1.8} speed={11000} strength={0.55} />
      <Rays x={cx} y={cy} size={W * 1.3} speed={7000} reverse color="#FF9F1C" strength={0.4} delay={200} />
      <Glow x={cx} y={cy} size={W * 1.1} />
      <Ripples x={cx} y={cy} at={[380, 620]} size={220} />
      <At x={cx} y={cy} size={300}>
        <Animated.View style={hero}>
          <Emoji char="🦁" size={170} />
        </Animated.View>
      </At>
      <At x={cx} y={cy - 125} size={120}>
        <Animated.View style={crown}>
          <Emoji char="👑" size={64} />
        </Animated.View>
      </At>
      <Title text="KING LION" y={cy + 120} delay={1200} />
      <Bits make={() => rise(W, H, { count: 24, from: 300, to: 2600, colors: [GOLD, '#FFE58A', '#FFB300'], size: [5, 10] })} />
      <Bits make={() => burst(cx, cy, { count: 18, delay: 1500, reach: W * 0.5, size: [16, 28], chars: ['✨', '⭐️'] })} />
    </Animated.View>
  );
}

function Jet({ W, H }: SceneProps) {
  const hero = useHero({ x: -W * 0.5, y: H * 0.24, s: 0.6 }, (h) => {
    const ease = Easing.inOut(Easing.sin);
    h.x.value = withTiming(W * 0.75, { duration: 3000, easing: ease });
    h.y.value = withTiming(-H * 0.34, { duration: 3000, easing: ease });
    h.s.value = withSequence(withTiming(1.35, { duration: 1500, easing: ease }), withTiming(0.8, { duration: 1500, easing: ease }));
  });
  return (
    <>
      <Glow x={W / 2} y={H * 0.45} size={W * 1.1} color="#7FC8FF" />
      <Bits
        make={() =>
          Array.from({ length: 11 }, () => {
            const size = rand(50, 120);
            return { x: W + size, y: H * rand(0.12, 0.8), dx: -W * rand(1.4, 1.9), dy: 0, delay: rand(0, 1800), duration: rand(1700, 2600), size, char: '☁️', grow: 1 };
          })
        }
      />
      <At x={W / 2} y={H * 0.45} size={260}>
        <Animated.View style={hero}>
          <Emoji char="✈️" size={140} />
        </Animated.View>
      </At>
      <Bits make={() => rain(W, H, { count: 18, from: 1200, to: 2800, chars: ['🪙', '✨'], size: [20, 30] })} />
    </>
  );
}

const FIREWORKS = [
  { at: 1200, x: 0.25, y: 0.2, colors: ['#FF5A8A', '#FFD54A'] },
  { at: 1900, x: 0.75, y: 0.17, colors: ['#5AD8FF', '#FFFFFF'] },
  { at: 2500, x: 0.5, y: 0.11, colors: ['#FFD54A', '#FF9F1C'] },
  { at: 3000, x: 0.3, y: 0.3, colors: ['#B7FF5A', '#5AD8FF'] },
  { at: 3000, x: 0.72, y: 0.3, colors: ['#FF5A8A', '#FFFFFF'] },
];

function Palace({ W, H }: SceneProps) {
  const cx = W / 2;
  const cy = H * 0.5;
  const hero = useHero({ y: 280, s: 0.8 }, (h) => {
    h.y.value = withTiming(0, { duration: 1100, easing: Easing.out(Easing.back(1.2)) });
    h.s.value = withTiming(1, { duration: 1100 });
  });
  return (
    <>
      <Rays x={cx} y={cy} size={W * 1.8} delay={500} speed={14000} strength={0.45} />
      <Glow x={cx} y={cy} size={W * 1.2} delay={300} />
      <At x={cx} y={cy} size={320}>
        <Animated.View style={hero}>
          <Emoji char="🏰" size={180} />
        </Animated.View>
      </At>
      <Title text="GOLD PALACE" y={cy + 125} delay={1100} />
      {FIREWORKS.map((f, i) => (
        <Bits key={i} make={() => burst(W * f.x, H * f.y, { count: 26, delay: f.at, reach: W * 0.28, size: [6, 11], colors: f.colors, fall: 70, duration: 1300 })} />
      ))}
      <Bits make={() => rain(W, H, { count: 26, from: 1500, to: 4000, chars: ['🪙', '💰', '✨'], size: [22, 32] })} />
    </>
  );
}

const scenes: Record<string, (p: SceneProps) => ReactNode> = { crown: Crown, drum: Drum, rocket: Rocket, car: Car, lion: Lion, jet: Jet, palace: Palace };

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  title: { fontSize: 34, fontWeight: '900', letterSpacing: 3, color: GOLD, textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 10 },
  banner: { position: 'absolute', left: 12 },
  bannerInner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 14, paddingVertical: 6, borderRadius: 999, maxWidth: 300 },
});
