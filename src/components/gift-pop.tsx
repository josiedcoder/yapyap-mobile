import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Txt } from '@/components/ui';
import { giftEmoji } from '@/lib/types';

export type GiftPopShow = { key: string; giftId: string; name: string; label: string };

/**
 * A small gift in a chat: it springs up from the bottom, hangs big in the middle with a ring
 * of sparkles, then floats off. Big gifts use the full-screen GiftFX instead.
 */
export function GiftPop({ show, onDone }: { show: GiftPopShow | null; onDone: () => void }) {
  if (!show) return null;
  return <Pop key={show.key} show={show} onDone={onDone} />;
}

const SPARKS = 10;

function Pop({ show, onDone }: { show: GiftPopShow; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const y = useSharedValue(height * 0.35);
  const scale = useSharedValue(0.2);
  const opacity = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => {
    opacity.value = withSequence(withTiming(1, { duration: 180 }), withDelay(1500, withTiming(0, { duration: 420 }, (ok) => ok && runOnJS(onDone)())));
    y.value = withSequence(withSpring(0, { damping: 11, stiffness: 120 }), withDelay(1100, withTiming(-height * 0.25, { duration: 600, easing: Easing.in(Easing.quad) })));
    scale.value = withSequence(withSpring(1.15, { damping: 8 }), withTiming(1, { duration: 200 }));
    burst.value = withDelay(250, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [burst, height, onDone, opacity, scale, y]);
  const gift = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: y.value }, { scale: scale.value }] }));
  const dim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]} />
      <Animated.View style={[styles.center, gift]}>
        {Array.from({ length: SPARKS }, (_, i) => (
          <Spark key={i} angle={(i / SPARKS) * Math.PI * 2} burst={burst} radius={Math.min(width * 0.32, 140)} />
        ))}
        <Txt size={96}>{giftEmoji[show.giftId] ?? '🎁'}</Txt>
        <View style={styles.label}>
          <Txt weight="bold" color="#121212" numberOfLines={1}>
            {show.label}
          </Txt>
        </View>
      </Animated.View>
    </View>
  );
}

function Spark({ angle, burst, radius }: { angle: number; burst: { value: number }; radius: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: burst.value < 0.05 ? 0 : 1 - burst.value,
    transform: [{ translateX: Math.cos(angle) * radius * burst.value }, { translateY: Math.sin(angle) * radius * burst.value - 20 }, { scale: 1 - burst.value * 0.5 }],
  }));
  return (
    <Animated.View style={[styles.spark, style]}>
      <Txt size={20}>✨</Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
  dim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  label: { marginTop: 8, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: '#FFD21F', maxWidth: 280 },
});
