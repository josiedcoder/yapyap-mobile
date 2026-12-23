import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Flag } from '@/components/flag';
import { GRID_GAP, GRID_PAD, LiveGrid, useTileWidth, useVisibleBand } from '@/components/live-grid';
import { PullRefresh } from '@/components/pull-refresh';
import { GridSkeleton } from '@/components/skeleton';
import { Button, Header, TextTabs, Txt } from '@/components/ui';
import { countryName } from '@/data/countries';
import { api } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';
import type { Live } from '@/lib/types';

const sorts = ['Popular', 'New', 'Group', 'PK', 'Games'] as const;
type Sort = (typeof sorts)[number];

/** Explore: everyone live right now in one country. */
export default function CountryLives() {
  const colors = useColors();
  const styles = useStyles();
  const { code: raw } = useLocalSearchParams<{ code: string }>();
  const code = String(raw ?? '').toUpperCase();
  const name = countryName(code) ?? code;
  const [sort, setSort] = useState<Sort>('Popular');
  const focused = useIsFocused();
  const tileWidth = useTileWidth();
  const visible = useVisibleBand(GRID_PAD);
  const query = useQuery({
    queryKey: ['lives', 'country', code, sort],
    queryFn: () => api<{ lives: Live[] }>(`/lives?tab=${encodeURIComponent(sort)}&country=${code}`),
    refetchInterval: focused ? 30_000 : false,
  });
  const items = query.data?.lives ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <Header title={name} subtitle={query.data ? (items.length ? `${items.length} live now` : 'Nobody live right now') : undefined}>
        <Flag code={code} size={30} />
      </Header>
      <TextTabs options={sorts} value={sort} onChange={setSort} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.grid}
        onScroll={visible.onScroll}
        scrollEventThrottle={visible.scrollEventThrottle}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {query.isLoading ? (
          <GridSkeleton ragged count={6} aspect={1.45} style={{ width: '100%', paddingHorizontal: 0 }} />
        ) : (
          <LiveGrid lives={items} tileWidth={tileWidth} band={visible.band} />
        )}
        {!query.isLoading && items.length === 0 && (
          <View style={styles.empty}>
            <Flag code={code} size={56} />
            <Txt color={colors.muted} style={{ textAlign: 'center' }}>
              {query.isError ? "Couldn't load lives. Pull down to try again." : `Nobody in ${name} is live right now.`}
            </Txt>
            <Button label="Explore other countries" variant="light" icon="plane" onPress={() => router.back()} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, padding: GRID_PAD, paddingBottom: 60, maxWidth: 600, width: '100%', alignSelf: 'center' },
  empty: { width: '100%', paddingVertical: 60, alignItems: 'center', gap: 14 },
}));
