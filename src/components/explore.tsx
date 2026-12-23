import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';

import { Flag } from '@/components/flag';
import { PullRefresh } from '@/components/pull-refresh';
import { Field, Txt } from '@/components/ui';
import { countries, countryName } from '@/data/countries';
import { flagImages } from '@/data/flags';
import { api } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { TOP_COUNTRIES } from '@/lib/live-countries';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

/** Lower case without accents, so "cote" finds Côte d’Ivoire. */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const COLUMNS = 4;

type Tile = { code: string; lives: number };

/**
 * Explore on Home: every country as a flag, the ones with people live right now first (with how
 * many), then the rest A to Z. Tap one to watch lives from there.
 */
export function Explore({ bottom }: { bottom: number }) {
  const colors = useColors();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const live = useQuery({
    queryKey: ['live-countries-now'],
    queryFn: () => api<{ countries: Tile[] }>('/lives/countries'),
    refetchInterval: 30_000,
  });
  const counts = new Map((live.data?.countries ?? []).map((c) => [c.code, c.lives]));
  const known = (code: string) => !!flagImages[code] && countryName(code) !== code;
  // Live now (busiest first), then the big countries people look for, then everyone else A to Z.
  const order = [
    ...(live.data?.countries ?? []).map((c) => c.code),
    ...TOP_COUNTRIES,
    ...countries.map(([code]) => code),
  ];
  const q = plain(query.trim());
  const tiles: Tile[] = [...new Set(order)]
    .filter((code) => known(code) && (!q || plain(countryName(code) ?? '').includes(q)))
    .map((code) => ({ code, lives: counts.get(code) ?? 0 }));
  const tileWidth = (Math.min(width, 600) - gutter * 2) / COLUMNS;

  return (
    <FlatList
      data={tiles}
      keyExtractor={(t) => t.code}
      numColumns={COLUMNS}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.list, { paddingBottom: 40 + bottom }]}
      refreshControl={<PullRefresh onRefresh={() => live.refetch()} />}
      ListHeaderComponent={
        <View style={{ gap: 6, paddingBottom: 8 }}>
          <Txt size={13} color={colors.muted}>
            Watch lives from anywhere in the world. Countries with people live now come first.
          </Txt>
          <Field label="Search countries" value={query} onChangeText={setQuery} placeholder="e.g. Ghana" autoCorrect={false} />
        </View>
      }
      ListEmptyComponent={
        <Txt color={colors.muted} style={{ paddingVertical: 20, textAlign: 'center' }}>
          No country matches that.
        </Txt>
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.lives ? `${countryName(item.code)}, ${item.lives} live` : (countryName(item.code) ?? item.code)}
          onPress={() => {
            haptics.select();
            router.push({ pathname: '/country/[code]', params: { code: item.code } });
          }}
          style={({ pressed }) => [styles.tile, { width: tileWidth }, pressed && { opacity: 0.7 }]}>
          <View style={[styles.flagRing, item.lives > 0 && { borderColor: colors.live }]}>
            <Flag code={item.code} size={52} />
          </View>
          {item.lives > 0 && (
            <View style={styles.count}>
              <View style={styles.dot} />
              <Txt size={10} weight="bold" color="#fff">
                {item.lives > 999 ? '999+' : item.lives}
              </Txt>
            </View>
          )}
          <Txt size={12} weight="semibold" numberOfLines={1} style={{ textAlign: 'center', maxWidth: tileWidth - 6 }}>
            {countryName(item.code)}
          </Txt>
        </Pressable>
      )}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  list: { paddingHorizontal: gutter, paddingTop: 10, maxWidth: 600, width: '100%', alignSelf: 'center' },
  tile: { alignItems: 'center', gap: 6, paddingVertical: 10 },
  flagRing: { padding: 2, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  count: { position: 'absolute', top: 6, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, height: 17, borderRadius: 9, backgroundColor: colors.live, transform: [{ translateX: 22 }] },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
}));
