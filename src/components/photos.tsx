import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Media, Txt } from '@/components/ui';
import { useColors } from '@/lib/theme';
import { cached } from '@/lib/types';

/** One slide of a profile: a photo or a short video. */
export type Slide = { url: string; video?: boolean };

/** The strip of small photos at the bottom shows this many at once and scrolls to the one on screen. */
const THUMB_W = 40;
const THUMB_GAP = 6;
const THUMBS_SHOWN = 3;
const STRIP_PAD = 16;
const STRIP_WIDTH = THUMBS_SHOWN * THUMB_W + (THUMBS_SHOWN - 1) * THUMB_GAP;

const pageOf = (e: NativeSyntheticEvent<NativeScrollEvent>, width: number) => Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));

// The player is a native object; its sound is switched on it directly.
function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

/** A looping video that plays only while it's the slide on screen. */
function SlideVideo({ uri, active, muted, fit }: { uri: string; active: boolean; muted: boolean; fit: 'cover' | 'contain' }) {
  // Kept on the phone after the first play, so swiping back or reopening doesn't download it again.
  const player = useVideoPlayer({ uri, useCaching: true }, (p) => {
    p.loop = true;
    p.muted = muted;
  });
  useEffect(() => {
    setPlayerMuted(player, muted);
  }, [muted, player]);
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return <VideoView player={player} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} contentFit={fit} nativeControls={false} pointerEvents="none" />;
}

/**
 * The photos and videos at the top of a profile: swipe through them, tap one to see it big.
 * Videos play muted here and with sound in the big view. Children (name, badges…) sit over
 * the bottom of every slide.
 */
export function ProfilePhotos({ photos, height, children, actions }: { photos: Slide[]; height: number; children?: ReactNode; actions?: ReactNode }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const list = useRef<FlatList<Slide>>(null);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  // Keep the photo on screen in the middle of the strip (or at its ends).
  useEffect(() => {
    strip.current?.scrollTo({ x: Math.max(0, page - 1) * (THUMB_W + THUMB_GAP), animated: true });
  }, [page]);

  const jump = (i: number) => {
    setPage(i);
    list.current?.scrollToOffset({ offset: i * width, animated: true });
  };

  return (
    <View>
      <View style={{ height, backgroundColor: colors.surface }}>
        {photos.length ? (
          <FlatList showsVerticalScrollIndicator={false}
            ref={list}
            data={photos}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            keyExtractor={(s, i) => `${i}-${s.url}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(pageOf(e, width))}
            onScroll={Platform.OS === 'web' ? (e) => setPage(pageOf(e, width)) : undefined}
            scrollEventThrottle={64}
            renderItem={({ item, index }) => (
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`${item.video ? 'Video' : 'Photo'} ${index + 1} of ${photos.length}. Open it bigger.`}
                onPress={() => setViewing(index)}
                style={{ width, height, backgroundColor: '#000' }}>
                {item.video ? (
                  // Paused while the big view is open, so only one plays.
                  <SlideVideo uri={item.url} active={index === page && viewing === null} muted fit="cover" />
                ) : (
                  <Image source={cached(item.url)} style={{ width, height }} contentFit="cover" transition={150} />
                )}
              </Pressable>
            )}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <Icon name="user" size={80} color={colors.placeholderIcon} strokeWidth={1.2} />
          </View>
        )}
        <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.82)']} locations={[0, 0.3, 0.5, 1]} style={StyleSheet.absoluteFill} />
        {/* The name and badges, then small tiles of every slide, over the bottom of the photo. */}
        <View pointerEvents="box-none" style={styles.foot}>
          {children}
          {(photos.length > 0 || actions) && (
          <View pointerEvents="box-none" style={styles.bottomRow}>
          {/* The tiles show even for a single photo, so the profile always looks the same. */}
          {photos.length > 0 ? (
            <ScrollView
              ref={strip}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbs}
              style={{ flexGrow: 0, flexShrink: 1, marginLeft: STRIP_PAD, width: photos.length > THUMBS_SHOWN ? STRIP_WIDTH : undefined }}>
              {photos.map((s, i) => (
                <Pressable
                  key={`${i}-${s.url}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${s.video ? 'video' : 'photo'} ${i + 1}`}
                  accessibilityState={{ selected: i === page }}
                  onPress={() => jump(i)}
                  style={[styles.thumb, { borderColor: i === page ? '#fff' : 'transparent', opacity: i === page ? 1 : 0.75 }]}>
                  {s.video ? <Media clip={{ video: s.url }} style={styles.thumbInner} iconSize={12} /> : <Image source={cached(s.url)} style={styles.thumbInner} contentFit="cover" transition={120} />}
                  {s.video && <VideoMark small />}
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {/* Buttons on the right of the photo strip (Follow, Message…). */}
          {actions && <View style={styles.actions}>{actions}</View>}
          </View>
          )}
        </View>
        <PhotoViewer photos={photos} start={viewing} onClose={() => setViewing(null)} />
      </View>
    </View>
  );
}

/** Full screen on black: swipe between slides, pinch photos to zoom on iPhone, videos play with sound. */
export function PhotoViewer({ photos, start, onClose }: { photos: Slide[]; start: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [muted, setMuted] = useState(false);
  const open = start !== null;
  const current = photos[page];

  return (
    <Modal visible={open} animationType="fade" transparent={false} onRequestClose={onClose} onShow={() => setPage(start ?? 0)} statusBarTranslucent supportedOrientations={['portrait']}>
      <View style={styles.viewer}>
        {open && (
          <FlatList
            data={photos}
            keyExtractor={(s, i) => `${i}-${s.url}`}
            horizontal
            pagingEnabled
            initialScrollIndex={start}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(pageOf(e, width))}
            onScroll={Platform.OS === 'web' ? (e) => setPage(pageOf(e, width)) : undefined}
            scrollEventThrottle={64}
            renderItem={({ item, index }) =>
              item.video ? (
                <View style={{ width, height }}>
                  <SlideVideo uri={item.url} active={index === page} muted={muted} fit="contain" />
                </View>
              ) : (
                <ScrollView
                  style={{ width, height }}
                  contentContainerStyle={{ width, height, alignItems: 'center', justifyContent: 'center' }}
                  maximumZoomScale={4}
                  minimumZoomScale={1}
                  bouncesZoom
                  centerContent
                  showsHorizontalScrollIndicator={false}
                  showsVerticalScrollIndicator={false}>
                  <Image source={cached(item.url)} style={{ width, height }} contentFit="contain" transition={120} />
                </ScrollView>
              )
            }
          />
        )}
        <View style={[styles.viewerTop, { top: insets.top + 8 }]}>
          <Txt size={14} weight="semibold" color="#fff">
            {photos.length > 1 ? `${page + 1} / ${photos.length}` : ''}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {current?.video && (
              <Pressable accessibilityRole="button" accessibilityLabel={muted ? 'Turn sound on' : 'Mute'} hitSlop={12} onPress={() => setMuted((m) => !m)} style={styles.close}>
                <Icon name="volume" size={20} color={muted ? 'rgba(255,255,255,0.5)' : '#fff'} strokeWidth={2.2} />
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose} style={styles.close}>
              <Icon name="x" size={20} color="#fff" strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** A small play mark for video thumbnails. */
export function VideoMark({ small }: { small?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.mark, small && styles.markSmall]}>
      <Icon name="play" size={small ? 9 : 12} color="#fff" strokeWidth={2.4} />
    </View>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 14, gap: 12 },
  thumbs: { gap: THUMB_GAP },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 10, paddingLeft: 4, paddingRight: 16 },
  thumb: { width: THUMB_W, height: 52, borderRadius: 9, borderWidth: 2, padding: 1.5 },
  thumbInner: { flex: 1, width: '100%', borderRadius: 6, overflow: 'hidden', backgroundColor: '#222' },
  markSmall: { left: 5, bottom: 5, width: 16, height: 16, borderRadius: 8 },
  mark: { position: 'absolute', left: 6, bottom: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
