import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ComponentProps } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { brand, DOT, SMILE } from '@/components/logo';
import { Txt } from '@/components/ui';

/** The launch screen's tile: the same width as `imageWidth` in app.json, so the hand-over is seamless. */
const TILE = 76;
const GROW = 1.45;
const BG = '#0D0D0F';

/** Length of the smile's curve, for drawing it on stroke by stroke. */
const SMILE_LEN = (() => {
  let len = 0;
  let last = [22, 50];
  for (let i = 1; i <= 64; i++) {
    const t = i / 64;
    const p = [(1 - t) ** 2 * 22 + 2 * (1 - t) * t * 50 + t * t * 78, (1 - t) ** 2 * 50 + 2 * (1 - t) * t * 86 + t * t * 50];
    len += Math.hypot(p[0] - last[0], p[1] - last[1]);
    last = p;
  }
  return Math.ceil(len) + 1;
})();

/** A Path that ignores `collapsable`: Animated adds it, and on the web it would reach the DOM as a bad attribute. */
function SmilePath({ collapsable: _collapsable, ...props }: ComponentProps<typeof Path> & { collapsable?: boolean }) {
  return <Path {...props} />;
}
const AnimatedPath = Animated.createAnimatedComponent(SmilePath);

/**
 * The logo coming to life on launch. The native launch screen shows the empty yellow tile;
 * this takes over in the same spot, then the tile swells, the red live dot drops in, the
 * smile draws itself and the name rises under it. The dot keeps pulsing like a recording
 * light until the app is ready, then everything fades into the first screen.
 */
export function LaunchIntro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [v] = useState(() => ({
    grow: new Animated.Value(0),
    dot: new Animated.Value(0),
    smile: new Animated.Value(0),
    word: new Animated.Value(0),
    ring: new Animated.Value(0),
    out: new Animated.Value(0),
  }));
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    let alive = true;
    // This screen now looks exactly like the launch screen, so it can go.
    SplashScreen.hideAsync().catch(() => {});
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(v.ring, { toValue: 1, duration: 950, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v.ring, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(250),
      ]),
    );
    // The animation starts straight away (waiting on the reduce-motion check first left the
    // yellow tile sitting empty); reduce motion then skips it to the end.
    const intro = Animated.parallel([
      Animated.spring(v.grow, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
      Animated.sequence([Animated.delay(150), Animated.spring(v.dot, { toValue: 1, friction: 4.2, tension: 80, useNativeDriver: true })]),
      Animated.sequence([Animated.delay(380), Animated.timing(v.smile, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.cubic), useNativeDriver: false })]),
      Animated.sequence([Animated.delay(760), Animated.timing(v.word, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
    ]);
    intro.start(() => {
      if (alive) setPlayed(true);
    });
    const pulseTimer = setTimeout(() => pulse.start(), 880);
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive || !reduce) return;
        intro.stop();
        clearTimeout(pulseTimer);
        for (const k of ['grow', 'dot', 'smile', 'word'] as const) v[k].setValue(1);
        setPlayed(true);
      });
    return () => {
      alive = false;
      clearTimeout(pulseTimer);
      intro.stop();
      pulse.stop();
    };
  }, [v]);

  // Once the face is drawn and the app is ready underneath, fade into it.
  useEffect(() => {
    if (!played || !ready) return;
    Animated.timing(v.out, { toValue: 1, duration: 360, delay: 120, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => onDone());
  }, [played, ready, v, onDone]);

  const scale = Animated.multiply(
    v.grow.interpolate({ inputRange: [0, 1], outputRange: [1, GROW] }),
    v.out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }),
  );
  const dotSize = TILE * (DOT.r * 2) / 100;
  const dotStyle = { position: 'absolute' as const, left: (TILE * (DOT.cx - DOT.r)) / 100, top: (TILE * (DOT.cy - DOT.r)) / 100, width: dotSize, height: dotSize, borderRadius: dotSize / 2 };

  return (
    <Animated.View
      accessibilityLabel="YapLive"
      style={[StyleSheet.absoluteFill, styles.screen, { opacity: v.out.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 1, 0] }) }]}>
      <Animated.View style={[styles.tile, { transform: [{ scale }] }]}>
        <Svg width={TILE} height={TILE} viewBox="0 0 100 100">
          <AnimatedPath
            d={SMILE}
            fill="none"
            stroke={brand.ink}
            strokeWidth={13}
            strokeLinecap="round"
            strokeDasharray={[SMILE_LEN, SMILE_LEN]}
            strokeDashoffset={v.smile.interpolate({ inputRange: [0, 1], outputRange: [SMILE_LEN, 0] })}
            opacity={v.smile.interpolate({ inputRange: [0, 0.04, 1], outputRange: [0, 1, 1] })}
          />
        </Svg>
        <Animated.View
          pointerEvents="none"
          style={[
            dotStyle,
            {
              borderWidth: 1.5,
              borderColor: brand.red,
              opacity: v.ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] }),
              transform: [{ scale: v.ring.interpolate({ inputRange: [0, 1], outputRange: [1, 3.4] }) }],
            },
          ]}
        />
        <Animated.View
          style={[
            dotStyle,
            {
              backgroundColor: brand.red,
              opacity: v.dot.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
              transform: [
                { translateY: v.dot.interpolate({ inputRange: [0, 1], outputRange: [-TILE * 0.85, 0] }) },
                { scale: v.ring.interpolate({ inputRange: [0, 0.18, 0.5, 1], outputRange: [1, 1.18, 1, 1] }) },
              ],
            },
          ]}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.word,
          {
            top: '50%',
            marginTop: (TILE * GROW) / 2 + 22,
            opacity: v.word,
            transform: [{ translateY: v.word.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
          },
        ]}>
        <Txt size={30} weight="displayHeavy" color="#FFFFFF" style={{ letterSpacing: -0.9 }}>
          YapLive
        </Txt>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: BG, alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
  tile: { width: TILE, height: TILE, borderRadius: TILE * 0.2246, backgroundColor: brand.yellow },
  word: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
