import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutLeft, SlideInLeft } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { GOLD, PersonAvatar, Txt } from '@/components/ui';
import { useSocketEvent } from '@/lib/realtime';
import { playSound } from '@/lib/sound';
import type { Person } from '@/lib/types';

type Arrival = { key: string; user: Person };

/** When the last arrival chime played, so a rush of people coming in doesn't ring nonstop. */
let lastChime = 0;

/**
 * Someone came into the live. As on Bigo, everyone gets a line in the chat (`onEnter`); the
 * host and the people on stage (`chime`) hear a soft doorbell, at most every few seconds;
 * and a Premium member gets a gold banner sliding across, with a sparkle everyone hears.
 * `sound` false (the viewer turned the live's sound off) keeps it quiet.
 */
export function Entrance({ liveId, top = 150, onEnter, chime = false, sound = true }: { liveId: string; top?: number; onEnter?: (user: Person) => void; chime?: boolean; sound?: boolean }) {
  const [queue, setQueue] = useState<Arrival[]>([]);
  const current = queue[0];

  useSocketEvent<{ liveId: string; user: Person }>('live:entrance', (e) => {
    if (e.liveId !== liveId) return;
    onEnter?.(e.user);
    if (sound && e.user.premium) playSound('live-vip', 0.7);
    else if (sound && chime && Date.now() - lastChime > 3000) {
      lastChime = Date.now();
      playSound('live-enter', 0.6);
    }
    if (!e.user.premium) return;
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
