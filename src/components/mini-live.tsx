import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { LiveMedia, ParticipantVideo } from '@/components/live-media';
import { LiveBadge, Media, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { miniLive, useMiniLive } from '@/lib/mini-live';
import { usePictureInPicture } from '@/lib/pip';
import { joinLive, useSocketEvent } from '@/lib/realtime';
import { clipOf, type Live, type MediaGrant } from '@/lib/types';

// The floating window: the live you left keeps playing (sound too) while you look around the
// app. Drag it to either side; tap it to go back in; × stops watching. When the app goes to
// the background it becomes the system's picture in picture.

const W = 112;
const H = 196;
const MARGIN = 10;

/** Screens it stays out of the way of: the live itself, going live, games, stories. */
const HIDDEN = /^\/(live\/|host-live|go-live|play\/|story\/|onboarding|sign-up|sign-in|forgot-password|profile-setup|update)/;

export function MiniLive() {
  const live = useMiniLive();
  const path = usePathname();
  if (!live || HIDDEN.test(path)) return null;
  return <Floating key={live.id} live={live} />;
}

function Floating({ live }: { live: Live }) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [grant, setGrant] = useState<MediaGrant | null>(null);
  const pip = usePictureInPicture(true, () => miniLive.close());

  useEffect(() => joinLive(live.id), [live.id]);
  useEffect(() => {
    let gone = false;
    void api<{ media?: MediaGrant }>(`/lives/${live.id}/token`, { method: 'POST' })
      .then((r) => !gone && setGrant(r.media ?? null))
      .catch((e) => e instanceof ApiError && e.status === 410 && miniLive.close());
    return () => {
      gone = true;
    };
  }, [live.id]);
  useSocketEvent<{ liveId: string }>('live:ended', (e) => e.liveId === live.id && miniLive.close());

  // Starts bottom right, above the tab bar and the Go Live button.
  const [pos] = useState(() => new Animated.ValueXY({ x: win.width - W - MARGIN, y: win.height - H - insets.bottom - 160 }));
  const [drag] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
      onPanResponderGrant: () => {
        pos.extractOffset();
      },
      onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        pos.flattenOffset();
        const { width, height } = win;
        const left = g.moveX < width / 2;
        const y = Math.min(Math.max(g.moveY - H / 2, insets.top + 8), height - H - insets.bottom - 70);
        Animated.spring(pos, { toValue: { x: left ? MARGIN : width - W - MARGIN, y }, useNativeDriver: false, friction: 7 }).start();
      },
    }),
  );

  const fallback = <Media source={live.video ? undefined : (live.host.photo ?? live.image)} clip={clipOf(live.video, live.poster)} pip style={StyleSheet.absoluteFill} iconSize={28} />;
  const video = <ParticipantVideo identity={live.host.id} fallback={fallback} pip />;

  return (
    <LiveMedia grant={grant} publish={false}>
      {pip ? (
        // Android's small window shows the whole app: fill it with the video.
        <View style={styles.pipFill}>{video}</View>
      ) : (
        <Animated.View style={[styles.box, { transform: pos.getTranslateTransform() }]} {...drag.panHandlers}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Back to ${live.host.name}'s live`}
            style={StyleSheet.absoluteFill}
            onPress={() => router.push({ pathname: '/live/[id]', params: { id: live.id } })}>
            {video}
          </Pressable>
          <View pointerEvents="none" style={styles.top}>
            <LiveBadge />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Stop watching" hitSlop={8} onPress={() => miniLive.close()} style={styles.close}>
            <Icon name="x" size={14} color="#fff" strokeWidth={2.6} />
          </Pressable>
          <View pointerEvents="none" style={styles.name}>
            <Txt size={11} weight="bold" color="#fff" numberOfLines={1} style={styles.shadow}>
              {live.host.name}
            </Txt>
          </View>
        </Animated.View>
      )}
    </LiveMedia>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: W,
    height: H,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#111',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  pipFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000' },
  top: { position: 'absolute', top: 6, left: 6 },
  close: { position: 'absolute', top: 5, right: 5, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
  name: { position: 'absolute', left: 7, right: 7, bottom: 6 },
  shadow: { textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
