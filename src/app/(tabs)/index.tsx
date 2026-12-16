import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/logo';
import { Icon } from '@/components/icon';
import { HouseCard } from '@/components/houses-browser';
import { Button, DarkPill, Empty, SectionHeader, IconButton, LiveBadge, Media, PillTabs, PersonAvatar, PremiumBadge, Star, TextTabs, Txt, VerifiedTick } from '@/components/ui';
import { GridSkeleton } from '@/components/skeleton';
import { RankingsBoard } from '@/components/rankings';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { clipOf, liveTitle, type House, type Live } from '@/lib/types';
import { gutter } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const homeTabs = ['Live', 'Houses', 'Rankings'] as const;
type HomeTab = (typeof homeTabs)[number];
/** How the Live grid is sorted; each one is a `tab` the API's /lives understands. */
const liveSorts = ['Popular', 'Group', 'Nearby', 'New'] as const;
type LiveSort = (typeof liveSorts)[number];

/** Unread counts for the bell and messages. */
export function useBadges() {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: ['badges'],
    queryFn: () => api<{ notifications: number; messages: number }>('/badges'),
    enabled: signedIn,
    refetchInterval: 60_000,
  }).data;
}

const GRID_PAD = 12;
const GRID_GAP = 8;

export default function HomeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [tab, setTab] = useState<HomeTab>('Live');
  const [sort, setSort] = useState<LiveSort>('Popular');
  const { width } = useWindowDimensions();
  const tileWidth = (Math.min(width, 600) - GRID_PAD * 2 - GRID_GAP) / 2;
  const { requireAuth, me } = useSession();
  const badges = useBadges();
  const space = useTabBarSpace();
  const live = tab === 'Live';
  const query = useQuery({
    enabled: live,
    queryKey: ['lives', sort],
    queryFn: () => api<{ lives: Live[] }>(`/lives?tab=${encodeURIComponent(sort)}`),
    refetchInterval: 30_000,
  });
  const items = query.data?.lives ?? [];
  const columns = masonry(items, tileWidth);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.logo}>
          <Logo size={32} text={24} />
        </View>
        <IconButton name="search" label="Search" onPress={() => router.push('/search')} />
        <IconButton name="bell" label="Notifications" dot={!!badges?.notifications} onPress={() => requireAuth('see your notifications') && router.push('/notifications')} />
        <IconButton name="chat" label="Messages" dot={!!badges?.messages} onPress={() => requireAuth('message people') && router.push('/messages')} />
        <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={() => router.push('/me')} hitSlop={6} style={styles.meButton}>
          {me ? <PersonAvatar person={me} size={32} ring="transparent" /> : <Icon name="user" color={colors.muted} />}
        </Pressable>
      </View>

      <PillTabs options={homeTabs} value={tab} onChange={setTab} />

      {tab === 'Rankings' && <RankingsBoard bottom={space} />}
      {tab === 'Houses' && <HomeHouses tileWidth={tileWidth} bottom={space} />}
      {live && <TextTabs options={liveSorts} value={sort} onChange={setSort} />}
      {live && (
      <ScrollView showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.grid, { paddingBottom: 110 + space }]}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
        {!query.isLoading &&
          columns.map((col, c) => (
          <View key={c} style={styles.column}>
            {col.map((t) =>
              t.live.kind === 'group' ? (
                <GroupTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} />
              ) : (
                <SoloTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} />
              ),
            )}
          </View>
        ))}
        {query.isLoading && <GridSkeleton ragged count={6} aspect={1.45} style={{ width: '100%', paddingHorizontal: 0 }} />}
        {!query.isLoading && items.length === 0 && (
          <View style={styles.empty}>
            <Txt color={colors.muted} style={{ textAlign: 'center' }}>
              {query.isError ? "Couldn't load lives. Pull down to try again." : 'Nobody is live here right now.'}
            </Txt>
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
  const query = useQuery({
    queryKey: ['houses', 'home'],
    queryFn: () => api<{ live: { live: Live; house: House }[]; popular: House[] }>('/houses/home'),
    refetchInterval: 30_000,
  });
  const live = query.data?.live ?? [];
  const yours = live.filter((x) => x.house.joined || x.house.isHost).map((x) => x.live);
  const others = live.filter((x) => !x.house.joined && !x.house.isHost).map((x) => x.live);
  const popular = query.data?.popular ?? [];
  const grid = (lives: Live[]) => (
    <View style={styles.houseGrid}>
      {masonry(lives, tileWidth).map((col, c) => (
        <View key={c} style={styles.column}>
          {col.map((t) => (t.live.kind === 'group' ? <GroupTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} /> : <SoloTile key={t.live.id} live={t.live} width={tileWidth} height={t.height} />))}
        </View>
      ))}
    </View>
  );
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 40 + bottom, maxWidth: 600, width: '100%', alignSelf: 'center' }}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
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

function openLive(id: string) {
  router.push({ pathname: '/live/[id]', params: { id } });
}

/* ---------- grid ---------- */

/** Seats shown on a group tile: one row of faces, host first, then +N for the rest. */
const SEATS_PER_ROW = 4;
const SEAT_GAP = 6;
const TILE_PAD = 10;

function seatSize(width: number) {
  return Math.floor((width - TILE_PAD * 2 - SEAT_GAP * (SEATS_PER_ROW - 1)) / SEATS_PER_ROW);
}

function tileHeight(live: Live, width: number) {
  const solo = Math.round(width * 1.3);
  if (live.kind !== 'group') return solo;
  // Taller than a solo tile by the row of faces on stage.
  return solo + seatSize(width) + SEAT_GAP + 8;
}

/** Two columns; each tile goes under whichever column is shorter, keeping the list order. */
function masonry(items: Live[], width: number) {
  const cols: { live: Live; height: number }[][] = [[], []];
  const heights = [0, 0];
  for (const live of items) {
    const c = heights[1]! < heights[0]! ? 1 : 0;
    const height = tileHeight(live, width);
    cols[c]!.push({ live, height });
    heights[c]! += height + GRID_GAP;
  }
  return cols;
}

function TileTop({ live }: { live: Live }) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.topLeft}>
        <LiveBadge />
        {live.pk && (
          <View style={styles.pk}>
            <Txt size={10} weight="displayHeavy" color="#fff" style={{ fontStyle: 'italic', letterSpacing: 0.4 }}>
              PK
            </Txt>
          </View>
        )}
        {live.starCount > 0 && (
          <View style={styles.stars}>
            <Star size={13} />
            <Txt size={11} weight="bold" color="#fff">
              {live.stars}
            </Txt>
          </View>
        )}
      </View>
      <View style={styles.topRight}>
        <DarkPill icon="eye">{live.viewers}</DarkPill>
      </View>
    </>
  );
}

function GroupTile({ live, width, height }: { live: Live; width: number; height: number }) {
  const colors = useColors();
  const styles = useStyles();
  const onStage = [live.host, ...(live.guests ?? [])];
  const extra = onStage.length > SEATS_PER_ROW ? onStage.length - (SEATS_PER_ROW - 1) : 0;
  const seats = extra ? onStage.slice(0, SEATS_PER_ROW - 1) : onStage;
  const size = seatSize(width);
  const title = liveTitle(live);
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${onStage.length} on stage, hosted by ${live.host.name}`}
      style={[styles.tile, { width, height }]}>
      <Media source={live.image} scrim style={StyleSheet.absoluteFill} />
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={styles.stageShade} />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <View style={styles.nameRow}>
          {live.house && <Icon name="house" size={14} color={colors.white} />}
          <Txt weight="bold" color={colors.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
        </View>
        <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ marginBottom: 8 }}>
          {onStage.length} on stage
        </Txt>
        <View style={styles.seats}>
          {seats.map((p, i) => (
            <PersonAvatar key={p.id} person={p} size={size} ring={i === 0 ? colors.white : 'transparent'} />
          ))}
          {!!extra && (
            <View style={[styles.more, { width: size, height: size, borderRadius: size / 2 }]}>
              <Txt size={12} weight="bold" color={colors.white}>
                +{extra}
              </Txt>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function SoloTile({ live, width, height }: { live: Live; width: number; height: number }) {
  const colors = useColors();
  const styles = useStyles();
  const title = liveTitle(live);
  const named = title !== live.host.name;
  const where = live.host.city;
  return (
    <Pressable
      onPress={() => openLive(live.id)}
      accessibilityRole="button"
      accessibilityLabel={named ? `${live.host.name} is live: ${title}` : `${live.host.name} is live`}
      style={[styles.tile, { width, height }]}>
      <Media source={live.video ? undefined : live.image} clip={clipOf(live.video, live.poster)} scrim style={StyleSheet.absoluteFill} />
      <TileTop live={live} />
      <View style={styles.bottom}>
        <View style={styles.nameRow}>
          {live.house && <Icon name="house" size={14} color={colors.white} />}
          <Txt weight="bold" color={colors.white} numberOfLines={named ? 2 : 1} style={{ flexShrink: 1 }}>
            {title}
          </Txt>
          {!named && live.host.verified && <VerifiedTick size={13} />}
          {!named && live.host.premium && <PremiumBadge size={13} />}
        </View>
        <View style={styles.nameRow}>
          {named && (
            <>
              <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ flexShrink: 1 }}>
                {live.host.name}
              </Txt>
              {live.host.verified && <VerifiedTick size={11} />}
              {live.host.premium && <PremiumBadge size={11} />}
            </>
          )}
          {!!where && (
            <Txt size={12} color="rgba(255,255,255,0.78)" numberOfLines={1} style={{ flexShrink: 1 }}>
              {named ? `· ${where}` : where}
            </Txt>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 8 },
  logo: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, padding: GRID_PAD, paddingBottom: 110, maxWidth: 600, width: '100%', alignSelf: 'center' },
  column: { gap: GRID_GAP },
  houseGrid: { flexDirection: 'row', gap: GRID_GAP, paddingHorizontal: GRID_PAD },
  tile: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surface },
  stageShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  seats: { flexDirection: 'row', gap: SEAT_GAP },
  more: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  topLeft: { position: 'absolute', top: 10, left: 10, alignItems: 'flex-start', gap: 5 },
  topRight: { position: 'absolute', top: 10, right: 10 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.5)' },
  pk: { height: 20, paddingHorizontal: 7, borderRadius: 6, justifyContent: 'center', backgroundColor: '#2F7BFF' },
  bottom: { position: 'absolute', left: TILE_PAD, right: TILE_PAD, bottom: TILE_PAD },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { width: '100%', paddingVertical: 60, alignItems: 'center' },
  fab: { position: 'absolute', right: gutter, bottom: 16, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  meButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
}));
