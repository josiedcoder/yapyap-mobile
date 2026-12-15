import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { FlatList, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/ui';
import { useColors } from '@/lib/theme';

const pageOf = (e: NativeSyntheticEvent<NativeScrollEvent>, width: number) => Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));

/**
 * The photos at the top of a profile: swipe through them, tap one to see it big.
 * Children (name, badges…) sit over the bottom of every photo.
 */
export function ProfilePhotos({ photos, height, topInset = 0, children }: { photos: string[]; height: number; topInset?: number; children?: ReactNode }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<number | null>(null);
  const many = photos.length > 1;

  return (
    <View style={{ height, backgroundColor: colors.surface }}>
      {photos.length ? (
        <FlatList
          data={photos}
          keyExtractor={(uri, i) => `${i}-${uri}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(pageOf(e, width))}
          onScroll={Platform.OS === 'web' ? (e) => setPage(pageOf(e, width)) : undefined}
          scrollEventThrottle={64}
          renderItem={({ item, index }) => (
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={`Photo ${index + 1} of ${photos.length}. Open it bigger.`} onPress={() => setViewing(index)}>
              <Image source={item} style={{ width, height }} contentFit="cover" transition={150} />
            </Pressable>
          )}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name="user" size={80} color={colors.placeholderIcon} strokeWidth={1.2} />
        </View>
      )}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.82)']}
        locations={[0, 0.3, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {many && (
        <View pointerEvents="none" style={[styles.bars, { top: topInset + 52 }]}>
          {photos.map((_, i) => (
            <View key={i} style={[styles.bar, { backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.35)' }]} />
          ))}
        </View>
      )}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {children}
      </View>
      <PhotoViewer photos={photos} start={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** Photos full screen, black behind, swipe between them, pinch to zoom on iPhone. */
export function PhotoViewer({ photos, start, onClose }: { photos: string[]; start: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const open = start !== null;

  return (
    <Modal visible={open} animationType="fade" transparent={false} onRequestClose={onClose} onShow={() => setPage(start ?? 0)} statusBarTranslucent supportedOrientations={['portrait']}>
      <View style={styles.viewer}>
        {open && (
          <FlatList
            data={photos}
            keyExtractor={(uri, i) => `${i}-${uri}`}
            horizontal
            pagingEnabled
            initialScrollIndex={start}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(pageOf(e, width))}
            onScroll={Platform.OS === 'web' ? (e) => setPage(pageOf(e, width)) : undefined}
            scrollEventThrottle={64}
            renderItem={({ item }) => (
              <ScrollView
                style={{ width, height }}
                contentContainerStyle={{ width, height, alignItems: 'center', justifyContent: 'center' }}
                maximumZoomScale={4}
                minimumZoomScale={1}
                bouncesZoom
                centerContent
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}>
                <Image source={item} style={{ width, height }} contentFit="contain" transition={120} />
              </ScrollView>
            )}
          />
        )}
        <View style={[styles.viewerTop, { top: insets.top + 8 }]}>
          <Txt size={14} weight="semibold" color="#fff">
            {photos.length > 1 ? `${page + 1} / ${photos.length}` : ''}
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={onClose} style={styles.close}>
            <Icon name="x" size={20} color="#fff" strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bars: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerTop: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
});
