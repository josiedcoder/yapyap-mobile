import { useQuery } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/icon';
import { HouseCard } from '@/components/houses-browser';
import { Button, Empty, SectionHeader, IconButton, PillTabs, PersonAvatar, TextTabs, Txt } from '@/components/ui';
import { GridSkeleton } from '@/components/skeleton';
import { GRID_GAP, GRID_PAD, LiveGrid, useTileWidth, useVisibleBand } from '@/components/live-grid';
import { RankingsBoard } from '@/components/rankings';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { Explore } from '@/components/explore';
import { PullRefresh } from '@/components/pull-refresh';
import { api } from '@/lib/api';
import { deviceCountry } from '@/lib/live-countries';
import { useBadges } from '@/lib/badges';
import { useSession } from '@/lib/session';
import type { House, Live } from '@/lib/types';
import { gutter } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const homeTabs = ['Live', 'Houses', 'Rankings', 'Explore'] as const;
type HomeTab = (typeof homeTabs)[number];
/** How the Live grid is sorted; each one is a `tab` the API's /lives understands. */
const liveSorts = ['Popular', 'Following', 'Group', 'Nearby', 'New', 'PK', 'Games'] as const;
type LiveSort = (typeof liveSorts)[number];


/** Each Home tab's icon: Live's is the red live dot. */
const tabIcons: Record<HomeTab, (color: string) => React.ReactNode> = {
  Live: () => <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF3B4E' }} />,
  Houses: (color) => <Icon name="house" size={16} color={color} />,
  Rankings: (color) => <Icon name="trophy" size={16} color={color} />,
  Explore: (color) => <Icon name="plane" size={16} color={color} />,
};

export default function HomeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [tab, setTab] = useState<HomeTab>('Live');
  const [sort, setSort] = useState<LiveSort>('Popular');
  const tileWidth = useTileWidth();
  const visible = useVisibleBand(GRID_PAD);
  const focused = useIsFocused();
  const { requireAuth, me, signedIn } = useSession();
  const badges = useBadges();
  const space = useTabBarSpace();
  const live = tab === 'Live';
  // Mostly lives from your country, with popular ones from elsewhere mixed in (the API mixes them).
  const mine = me?.country ?? deviceCountry() ?? '';
  const query = useQuery({
    enabled: live,
    queryKey: ['lives', sort, mine],
    queryFn: () => api<{ lives: Live[] }>(`/lives?tab=${encodeURIComponent(sort)}&countries=${mine}`),
    // Fresh every 30 seconds, but only while Home is the tab in front.
    refetchInterval: focused ? 30_000 : false,
  });
  const items = query.data?.lives ?? [];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.logo}>
          <Logo size={32} text={24} />
        </View>
        <IconButton name="search" label="Search" onPress={() => router.push('/search')} />
        <IconButton name="bell" label="Notifications" count={badges?.notifications} onPress={() => requireAuth('see your notifications') && router.push('/notifications')} />
        <IconButton name="inbox" label="Messages" count={badges?.messages} onPress={() => requireAuth('message people') && router.push('/messages')} />
        <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={() => router.push('/me')} hitSlop={6} style={styles.meButton}>
          {me ? <PersonAvatar person={me} size={32} ring="transparent" /> : <Icon name="user" color={colors.muted} />}
        </Pressable>
      </View>

      <PillTabs options={homeTabs} value={tab} onChange={setTab} icons={tabIcons} />

      {tab === 'Rankings' && <RankingsBoard kinds={['Top hosts', 'Top gifters']} bottom={space} />}
      {tab === 'Houses' && <HomeHouses tileWidth={tileWidth} bottom={space} />}
      {live && <TextTabs options={liveSorts} value={sort} onChange={setSort} />}
      {tab === 'Explore' && <Explore bottom={space} />}
      {live && (
      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.grid, { paddingBottom: 110 + space }]}
        onScroll={visible.onScroll}
        scrollEventThrottle={visible.scrollEventThrottle}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {!query.isLoading && <LiveGrid lives={items} tileWidth={tileWidth} band={visible.band} />}
        {query.isLoading && <GridSkeleton ragged count={6} aspect={1.45} style={{ width: '100%', paddingHorizontal: 0 }} />}
        {!query.isLoading && items.length === 0 && (
          <View style={styles.empty}>
            <Txt color={colors.muted} style={{ textAlign: 'center' }}>
              {query.isError
                ? "Couldn't load lives. Pull down to try again."
                : sort === 'Following' && !signedIn
                  ? 'Sign up to follow people and see their lives here.'
                  : sort === 'Following'
                    ? 'Nobody you follow is live right now.'
                    : sort === 'Games'
                      ? 'Nobody is playing a game live right now.'
                      : sort === 'PK'
                        ? 'No PK battles on right now.'
                      : 'Nobody is live here right now.'}
            </Txt>
            {sort === 'Following' && !signedIn && <Button label="Sign up" style={{ marginTop: 12 }} onPress={() => requireAuth('follow people')} />}
          </View>
        )}
      </ScrollView>
      )}

      {live && <Button label="Go Live" icon="video" size="lg" haptic="press" onPress={() => requireAuth('go live') && router.push('/go-live')} style={[styles.fab, { bottom: 16 + space }]} />}
    </SafeAreaView>
  );
}

/**
 * Houses on Home: houses live right now, the ones you're in first, then popular houses you
 * haven't joined to fill the list when few are live.
 */
function HomeHouses({ tileWidth, bottom }: { tileWidth: number; bottom: number }) {
  const colors = useColors();
  const styles = useStyles();
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: ['houses', 'home'],
    queryFn: () => api<{ live: { live: Live; house: House }[]; popular: House[] }>('/houses/home'),
    refetchInterval: focused ? 30_000 : false,
  });
  const live = query.data?.live ?? [];
  const yours = live.filter((x) => x.house.joined || x.house.isHost).map((x) => x.live);
  const others = live.filter((x) => !x.house.joined && !x.house.isHost).map((x) => x.live);
  const popular = query.data?.popular ?? [];
  const grid = (lives: Live[]) => (
    <View style={styles.houseGrid}>
      <LiveGrid lives={lives} tileWidth={tileWidth} />
    </View>
  );
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 40 + bottom, maxWidth: 600, width: '100%', alignSelf: 'center' }}
      refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
      {query.isPending ? (
        <GridSkeleton count={4} aspect={1.45} style={{ paddingTop: 12 }} />
      ) : query.isError ? (
        <Empty icon="house" title="Couldn't load houses" note="Pull down to try again." />
      ) : (
        <>
          {!!yours.length && <SectionHeader title="Live in your houses" />}
          {!!yours.length && grid(yours)}
          {!!others.length && <SectionHeader title={yours.length ? 'Live in other houses' : 'Live in houses'} />}
          {!!others.length && grid(others)}
          {!live.length && (
            <Txt size={13} color={colors.muted} style={{ paddingHorizontal: gutter, paddingTop: 14 }}>
              No house is live right now. Here are popular houses to join.
            </Txt>
          )}
          {!!popular.length && <SectionHeader title="Popular houses" action="See all" onAction={() => router.push('/houses')} />}
          <View style={{ gap: 12, paddingHorizontal: gutter }}>
            {popular.map((h) => (
              <HouseCard key={h.id} h={h} />
            ))}
          </View>
          <Button label="All houses" variant="light" icon="house" style={{ alignSelf: 'center', marginTop: 20 }} onPress={() => router.push('/houses')} />
        </>
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 8 },
  logo: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, padding: GRID_PAD, paddingBottom: 110, maxWidth: 600, width: '100%', alignSelf: 'center' },
  houseGrid: { flexDirection: 'row', gap: GRID_GAP, paddingHorizontal: GRID_PAD },
  empty: { width: '100%', paddingVertical: 60, alignItems: 'center' },
  fab: { position: 'absolute', right: gutter, bottom: 16, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  meButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
}));
