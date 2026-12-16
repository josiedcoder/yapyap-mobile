import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutLeft, SlideInLeft } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { GOLD, PersonAvatar, Txt } from '@/components/ui';
import { useSocketEvent } from '@/lib/realtime';
import type { Person } from '@/lib/types';

type Arrival = { key: string; user: Person };

/**
 * A Premium member's gold entrance: a banner slides in across the live for a few seconds,
 * one at a time. `onEnter` lets the screen add a line to its chat too.
 */
export function Entrance({ liveId, top = 150, onEnter }: { liveId: string; top?: number; onEnter?: (user: Person) => void }) {
  const [queue, setQueue] = useState<Arrival[]>([]);
  const current = queue[0];

  useSocketEvent<{ liveId: string; user: Person }>('live:entrance', (e) => {
    if (e.liveId !== liveId) return;
    onEnter?.(e.user);
    setQueue((q) => (q.some((a) => a.user.id === e.user.id) ? q : [...q, { key: `${e.user.id}-${Date.now()}`, user: e.user }].slice(-5)));
  });

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 3600);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top }]}>
      <Animated.View key={current.key} entering={SlideInLeft.springify().damping(15)} exiting={FadeOutLeft} style={styles.banner}>
        <LinearGradient colors={['#FFE08A', GOLD, '#E89A10']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        <PersonAvatar person={current.user} size={34} ring="#FFF3C4" />
        <View style={{ flexShrink: 1 }}>
          <Txt size={14} weight="bold" color="#1A1400" numberOfLines={1}>
            {current.user.name}
          </Txt>
          <Txt size={11} weight="semibold" color="#4A3600">
            Premium · has entered
          </Txt>
        </View>
        <Icon name="crown" size={20} color="#1A1400" strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 8, right: 8 },
  banner: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 4,
    paddingRight: 14,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    maxWidth: 320,
    boxShadow: '0 4px 18px rgba(255,200,61,0.45)',
  },
});
