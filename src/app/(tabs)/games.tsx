import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { GameRequests, NewMatchSheet } from '@/components/game-requests';
import { LiveGrid, useTileWidth } from '@/components/live-grid';
import { RankingsBoard } from '@/components/rankings';
import { GridSkeleton } from '@/components/skeleton';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { AvatarStack, Button, CoinBalance, Empty, LiveBadge, PillTabs, ScreenTitle, SectionHeader, Tag, TextTabs, Txt } from '@/components/ui';
import { categoryInfo, gameCategories, games, leaderboard, type Game, type GameCategory } from '@/data/sample';
import { api } from '@/lib/api';
import { useGameRequests } from '@/lib/match';
import { useSession } from '@/lib/session';
import type { Live } from '@/lib/types';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const views = ['Games', 'Live', 'Requests', 'Rankings'] as const;

function openGame(id: string) {
  router.push({ pathname: '/game/[id]', params: { id } });
}

export default function GamesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [filter, setFilter] = useState<GameCategory>('All');
  const [view, setView] = useState<(typeof views)[number]>('Games');
  const [playOnline, setPlayOnline] = useState(false);
  const { signedIn, requireAuth, me } = useSession();
  const requests = useGameRequests(signedIn);
  const waiting = (requests.data?.incoming.length ?? 0) + (requests.data?.mine.filter((m) => m.myTurn).length ?? 0);
  const space = useTabBarSpace();
  // All shows every kind in its own section; a tab shows just that kind. Cozy games are a strip.
  const sections = (filter === 'All' ? (['Board', 'Cards', 'Sports', 'Party'] as const) : filter === 'Cozy' ? [] : [filter]).map((c) => ({
    category: c,
    list: games.filter((g) => g.category === c),
  }));
  const cozy = games.filter((g) => g.category === 'Cozy');
  const { width } = useWindowDimensions();
  const cardWidth = (width - gutter * 2 - 10) / 2;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenTitle title="Games">
        <CoinBalance amount={(me?.coins ?? 0).toLocaleString()} />
      </ScreenTitle>
      <PillTabs options={views} value={view} onChange={setView} />
      {view === 'Rankings' && <RankingsBoard kinds={['Top gamers']} bottom={space} />}
      {view === 'Live' && <GameLives bottom={space} />}
      {view === 'Requests' && <GameRequests bottom={space} />}
      {view === 'Games' && (
      <>
      <TextTabs options={gameCategories} value={filter} onChange={setFilter} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 + space }}>
        <View style={styles.hero}>
          <View style={styles.heroIcon} pointerEvents="none">
            <GameLogo id="trivia" size={84} />
          </View>
          <View style={styles.row}>
            <LiveBadge />
            <Tag>Tonight · 8:00 PM WAT</Tag>
          </View>
          <Txt size={24} weight="display" style={{ letterSpacing: -0.4 }}>
            Trivia Clash
          </Txt>
          <Txt size={13} color={colors.muted} style={{ maxWidth: 220, lineHeight: 19 }}>
            Answer 10 questions faster than everyone in the room. Free to enter, top 3 win badges.
          </Txt>
          <View style={[styles.row, { gap: 10 }]}>
            <Button label="Join for free" size="sm" style={{ height: 38 }} onPress={() => openGame('trivia')} />
            <AvatarStack people={leaderboard.slice(0, 3).map((l) => l.person)} size={24} ring={colors.surface} />
            <Txt size={12} color={colors.muted}>
              3,210 playing
            </Txt>
          </View>
        </View>

        <Pressable accessibilityRole="button" onPress={() => (waiting ? setView('Requests') : requireAuth('play online') && setPlayOnline(true))} style={styles.online}>
          <View style={styles.row}>
            <GameLogo id="ludo" size={40} />
            <View style={{ marginLeft: -14 }}>
              <GameLogo id="whot" size={40} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="bold">{waiting ? `${waiting} game${waiting === 1 ? '' : 's'} waiting for you` : 'Play real people online'}</Txt>
            <Txt size={12} color={colors.muted}>
              {waiting ? 'Requests and your turns' : 'Ask friends to a game of Ludo or Whot'}
            </Txt>
          </View>
          <View style={[styles.watch, waiting ? { backgroundColor: colors.yellow } : null]}>
            <Txt size={13} weight="bold" color={waiting ? '#121212' : colors.text}>
              {waiting ? 'Open' : 'Play'}
            </Txt>
          </View>
        </Pressable>

        {sections.map(({ category, list }) => (
          <View key={category}>
            <SectionHeader title={categoryInfo[category].title} action={String(list.length)} />
            <Txt size={13} color={colors.muted} style={styles.cozyNote}>
              {categoryInfo[category].note}
            </Txt>
            <View style={styles.grid}>
              {list.map((g) => (
                <GameCard key={g.id} game={g} width={cardWidth} />
              ))}
            </View>
          </View>
        ))}

        {(filter === 'All' || filter === 'Cozy') && (
          <>
            <SectionHeader title={categoryInfo.Cozy.title} />
            <Txt size={13} color={colors.muted} style={styles.cozyNote}>
              {categoryInfo.Cozy.note}
            </Txt>
            <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} style={styles.cozyScroll} contentContainerStyle={styles.cozyRow}>
              {cozy.map((g) => (
                <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`${g.name}, coming soon`} onPress={() => openGame(g.id)} style={styles.cozy}>
                  <GameLogo id={g.id} size={56} />
                  <Txt size={14} weight="bold" numberOfLines={1}>
                    {g.name}
                  </Txt>
                  <Tag>Coming soon</Tag>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

      </ScrollView>
      </>
      )}
      <NewMatchSheet open={playOnline} onClose={() => setPlayOnline(false)} />
    </SafeAreaView>
  );
}

/** Lives where the host is playing a game: the Live view. */
function GameLives({ bottom = 0 }: { bottom?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const tileWidth = useTileWidth();
  const { requireAuth } = useSession();
  const query = useQuery({ queryKey: ['lives', 'Games'], queryFn: () => api<{ lives: Live[] }>('/lives?tab=Games'), refetchInterval: 30_000 });
  const lives = query.data?.lives ?? [];
  const body = query.isPending ? (
    <GridSkeleton count={4} aspect={1.45} style={{ width: '100%', paddingHorizontal: 0 }} />
  ) : lives.length ? (
    <LiveGrid lives={lives} tileWidth={tileWidth} />
  ) : (
    <View style={{ width: '100%' }}>
      <Empty icon="games" title="Nobody’s playing live right now" note="Go live with a game and let people watch and join in." />
      <Button label="Go live with a game" icon="video" style={{ alignSelf: 'center', marginTop: 4 }} onPress={() => requireAuth('go live') && router.push('/go-live')} />
    </View>
  );
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.liveGrid, { paddingTop: 4, paddingBottom: 40 + bottom }]}
      refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.muted} />}>
      {body}
    </ScrollView>
  );
}

const shortMode = { Cozy: 'Cozy', 'With friends': 'Friends', 'Vs computer': 'Vs CPU', 'In lives': 'In lives' } as const;

function GameCard({ game, width }: { game: Game; width: number }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={game.name} onPress={() => openGame(game.id)} style={[styles.game, { width }, game.comingSoon && { opacity: 0.6 }]}>
      <View style={styles.gameTop}>
        <GameLogo id={game.id} size={52} />
        {game.friends && <AvatarStack people={game.friends} size={24} ring={colors.surface} />}
      </View>
      <View>
        <Txt size={15} weight="bold">
          {game.name}
        </Txt>
        <Txt size={12} color={colors.muted}>
          {game.players}
        </Txt>
      </View>
      <View style={styles.gameFoot}>
        <Tag>{game.comingSoon ? 'Coming soon' : shortMode[game.mode]}</Tag>
        {game.playing && (
          <Txt size={12} color={colors.muted}>
            {game.playing} playing
          </Txt>
        )}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hero: { marginHorizontal: gutter, marginTop: 4, padding: 18, gap: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  heroIcon: { position: 'absolute', right: 18, top: 18, transform: [{ rotate: '8deg' }] },
  cozyNote: { paddingHorizontal: gutter, marginTop: -4, marginBottom: 10, lineHeight: 19 },
  cozyScroll: { flexGrow: 0, flexShrink: 0 },
  cozyRow: { gap: 10, paddingHorizontal: gutter },
  cozy: { width: 132, padding: 12, gap: 8, borderRadius: radius.md, backgroundColor: colors.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: gutter },
  game: { minHeight: 150, padding: 14, gap: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  gameTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gameFoot: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  online: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginTop: 16, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  liveGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12, maxWidth: 600, width: '100%', alignSelf: 'center' },
  watch: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
}));
