import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Shared art for the board games: a lit table behind the board, a wooden frame around it,
 * a soft sheen across the squares, glossy pieces, and motion so pieces travel instead of
 * blinking from square to square.
 */

/** A pool of light over a dark table, fading to a vignette at the edges. */
export function TableBackdrop({ base, glow }: { base: string; glow: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="tb-glow" cx="50%" cy="44%" rx="75%" ry="48%" fx="50%" fy="40%">
            <Stop offset="0" stopColor={glow} stopOpacity="0.55" />
            <Stop offset="0.55" stopColor={glow} stopOpacity="0.12" />
            <Stop offset="1" stopColor={glow} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="tb-vig" cx="50%" cy="50%" rx="80%" ry="70%">
            <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.65" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={base} />
        <Rect width="100%" height="100%" fill="url(#tb-glow)" />
        <Rect width="100%" height="100%" fill="url(#tb-vig)" />
      </Svg>
    </View>
  );
}

const WOODS = {
  walnut: ['#8A5A34', '#5E3A21', '#9A6A3E', '#4B2D18', '#7A4E2C'],
  ebony: ['#4A3A30', '#2A201A', '#55443A', '#1E1713', '#3C2F27'],
};

/** A thin random-looking grain, the same every render. */
function grain(size: number, seed: number) {
  const lines: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = (n: number) => (((Math.sin(seed + i * 9.17 + n * 3.71) * 10000) % 1) + 1) % 1;
    const y = (i + 0.5) * (size / 16) + (r(1) - 0.5) * 6;
    const a = (r(2) - 0.5) * 8;
    const b = (r(3) - 0.5) * 8;
    lines.push(`M0 ${y.toFixed(1)} C${(size * 0.3).toFixed(1)} ${(y + a).toFixed(1)} ${(size * 0.6).toFixed(1)} ${(y + b).toFixed(1)} ${size} ${(y + a / 2).toFixed(1)}`);
  }
  return lines;
}

/**
 * A wooden frame with a bevel and a cast shadow. Children fill the inside, which is
 * `size - 2 * frame` across.
 */
export function WoodFrame({ size, frame, wood = 'walnut', children }: { size: number; frame: number; wood?: keyof typeof WOODS; children: ReactNode }) {
  const w = WOODS[wood];
  const [lines] = useState(() => grain(400, wood === 'walnut' ? 3 : 11));
  const inner = size - frame * 2;
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: frame * 0.9 }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`wf-${wood}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={w[0]} />
            <Stop offset="0.3" stopColor={w[1]} />
            <Stop offset="0.55" stopColor={w[2]} />
            <Stop offset="0.8" stopColor={w[3]} />
            <Stop offset="1" stopColor={w[4]} />
          </LinearGradient>
          <LinearGradient id={`wf-bevel-${wood}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.35" />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={frame * 0.9} fill={`url(#wf-${wood})`} />
        <G scale={size / 400} opacity={0.22}>
          {lines.map((d, i) => (
            <Path key={i} d={d} stroke="#1A0E06" strokeWidth={i % 3 === 0 ? 1.4 : 0.7} fill="none" />
          ))}
        </G>
        <Rect x={0.75} y={0.75} width={size - 1.5} height={size - 1.5} rx={frame * 0.9} fill="none" stroke={`url(#wf-bevel-${wood})`} strokeWidth={1.5} />
        <Rect x={frame - 2} y={frame - 2} width={inner + 4} height={inner + 4} rx={3} fill="#000" fillOpacity={0.45} />
      </Svg>
      <View style={{ position: 'absolute', left: frame, top: frame, width: inner, height: inner, borderRadius: 2, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

/** Light catching the top-left of a board and falling away to the bottom-right. Draw it last. */
export function BoardSheen({ size }: { size: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.18" />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} fill="url(#sheen)" />
      </Svg>
    </View>
  );
}

/** A soft shadow for a piece standing on a square. */
export function PieceShadow({ size }: { size: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', bottom: size * 0.06, width: size * 0.7, height: size * 0.2, borderRadius: size, backgroundColor: 'rgba(0,0,0,0.28)' }} />
  );
}

type Shade = { hi: string; base: string; lo: string; ring: string };
export const discShades: Record<'red' | 'black' | 'ivory', Shade> = {
  red: { hi: '#FF7A8C', base: '#D41E3A', lo: '#6E0B1A', ring: 'rgba(255,255,255,0.28)' },
  black: { hi: '#6A625C', base: '#2A2522', lo: '#070605', ring: 'rgba(255,255,255,0.16)' },
  ivory: { hi: '#FFFFFF', base: '#EDE3CF', lo: '#A8977A', ring: 'rgba(0,0,0,0.14)' },
};

/** A turned draughts piece: thickness, ridges, a highlight, and a gold crown for a king. */
export function GlossyDisc({ size, shade, king, ready }: { size: number; shade: Shade; king?: boolean; ready?: boolean }) {
  const id = `disc-${shade.base.slice(1)}`;
  return (
    <Svg width={size} height={size * 1.06} viewBox="0 0 100 106">
      <Defs>
        <RadialGradient id={id} cx="38%" cy="32%" r="75%">
          <Stop offset="0" stopColor={shade.hi} />
          <Stop offset="0.55" stopColor={shade.base} />
          <Stop offset="1" stopColor={shade.lo} />
        </RadialGradient>
        <LinearGradient id="disc-crown" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFF3B0" />
          <Stop offset="0.5" stopColor="#F6D446" />
          <Stop offset="1" stopColor="#B07E12" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={50} cy={60} rx={47} ry={44} fill="#000" fillOpacity={0.35} />
      <Circle cx={50} cy={55} r={45} fill={shade.lo} />
      <Circle cx={50} cy={49} r={45} fill={`url(#${id})`} />
      <Circle cx={50} cy={49} r={34} fill="none" stroke={shade.ring} strokeWidth={2.5} />
      <Circle cx={50} cy={49} r={27} fill="none" stroke="#000" strokeOpacity={0.18} strokeWidth={2} />
      <Ellipse cx={36} cy={28} rx={18} ry={9} fill="#FFFFFF" fillOpacity={0.3} transform="rotate(-25 36 28)" />
      {king && (
        <G>
          <Path d="M28 58 L31 38 L41 48 L50 32 L59 48 L69 38 L72 58 Z" fill="url(#disc-crown)" stroke="#7A5208" strokeWidth={1.5} strokeLinejoin="round" />
          <Rect x={28} y={58} width={44} height={6} rx={2} fill="url(#disc-crown)" stroke="#7A5208" strokeWidth={1.2} />
          <Circle cx={50} cy={31} r={3} fill="#FFF3B0" />
        </G>
      )}
      {ready && <Circle cx={50} cy={49} r={47} fill="none" stroke="#F6D446" strokeWidth={5} />}
    </Svg>
  );
}

/** A glossy ludo token: a dome with a white rim, as seen from above. */
export function GlossyToken({ size, colour, ready }: { size: number; colour: string; ready?: boolean }) {
  const id = `tok-${colour.replace('#', '')}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="38%" cy="32%" r="70%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
          <Stop offset="0.3" stopColor={colour} />
          <Stop offset="0.75" stopColor={colour} />
          <Stop offset="1" stopColor="#000000" stopOpacity="0.4" />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={54} r={44} fill="#000" fillOpacity={0.35} />
      <Circle cx={50} cy={50} r={44} fill={ready ? '#111' : '#FFFFFF'} />
      <Circle cx={50} cy={50} r={36} fill={colour} />
      <Circle cx={50} cy={50} r={36} fill={`url(#${id})`} />
      <Circle cx={50} cy={50} r={14} fill="#FFFFFF" fillOpacity={0.22} />
      <Ellipse cx={38} cy={34} rx={13} ry={7} fill="#FFFFFF" fillOpacity={0.55} transform="rotate(-30 38 34)" />
    </Svg>
  );
}

/**
 * Moves its children to (x, y) smoothly, with a little hop, whenever the target changes.
 * With `via`, it hops through those points first, one square at a time (a Ludo token walking
 * the track); `delay` holds it back, e.g. until the piece that captured it has landed.
 * Place it inside a positioned parent; it sits at the parent's top-left.
 */
export function Glide({ x, y, ms = 220, hop = 0.12, via, delay = 0, style, children }: { x: number; y: number; ms?: number; hop?: number; via?: { x: number; y: number }[]; delay?: number; style?: ViewStyle; children: ReactNode }) {
  const [pos] = useState(() => new Animated.ValueXY({ x, y }));
  const [lift] = useState(() => new Animated.Value(0));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const points = [...(via ?? []), { x, y }];
    const step = points.length > 1 ? Math.max(110, Math.round(ms * 0.55)) : ms;
    const hopTo = (pt: { x: number; y: number }) =>
      Animated.parallel([
        Animated.timing(pos, { toValue: pt, duration: step, easing: points.length > 1 ? Easing.inOut(Easing.quad) : Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(lift, { toValue: 0, duration: 0, useNativeDriver: true }),
          Animated.timing(lift, { toValue: 1, duration: step, easing: Easing.linear, useNativeDriver: true }),
        ]),
      ]);
    const run = Animated.sequence([...(delay ? [Animated.delay(delay)] : []), ...points.map(hopTo)]);
    run.start();
    return () => run.stop();
  }, [x, y, ms, via, delay, pos, lift]);
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: 0, top: 0 },
        style,
        {
          transform: [
            { translateX: pos.x },
            { translateY: pos.y },
            { scale: lift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1 + hop, 1] }) },
          ],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/** Slides in from an offset once, when mounted: for a piece that just arrived on its square. */
export function SlideIn({ dx, dy, ms = 200, children }: { dx: number; dy: number; ms?: number; children: ReactNode }) {
  const [t] = useState(() => new Animated.Value(dx || dy ? 0 : 1));
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [t, ms]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
          { scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.14, 1] }) },
        ],
      }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
});
