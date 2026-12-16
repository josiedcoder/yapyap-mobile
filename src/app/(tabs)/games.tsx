import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameLogo } from '@/components/game-logo';
import { RankingsBoard } from '@/components/rankings';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { AvatarStack, Button, Chips, CoinBalance, LiveBadge, Media, PersonAvatar, ScreenTitle, SectionHeader, Tag, Txt, UnderlineTabs } from '@/components/ui';
import { gameFilters, gameInvites, gameRooms, games, leaderboard, type Game, type GameFilter } from '@/data/sample';
import { gutter, radius } from '@/theme';
import { makeStyles, useColors } from '@/lib/theme';

const views = ['Games', 'Rankings'] as const;

function openGame(id: string) {
  router.push({ pathname: '/game/[id]', params: { id } });
}

export default function GamesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [filter, setFilter] = useState<GameFilter>('All');
  const [view, setView] = useState<(typeof views)[number]>('Games');
  const space = useTabBarSpace();
  // On All, the cozy games sit in their own strip above, so Play now skips them.
  const shown = filter === 'All' ? games.filter((g) => !g.playOnLive) : games.filter((g) => g.mode === filter);
  const cozy = games.filter((g) => g.playOnLive);
  const { width } = useWindowDimensions();
  const cardWidth = (width - gutter * 2 - 10) / 2;

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenTitle title="Games">
        <CoinBalance amount="1,250" />
      </ScreenTitle>
      <UnderlineTabs options={views} value={view} onChange={setView} />
      {view === 'Rankings' ? (
        <RankingsBoard kinds={['Top gamers']} bottom={space} />
      ) : (
      <>
      <Chips options={gameFilters} value={filter} onChange={setFilter} />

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

        <SectionHeader title="Invites" />
        <View style={{ gap: 8, paddingHorizontal: gutter }}>
          {gameInvites.map((inv) => (
            <View key={inv.id} style={styles.invite}>
              <View>
                <PersonAvatar person={inv.from} size={44} ring="transparent" />
                <View style={styles.inviteBadge}>
                  <GameLogo id={inv.gameId} size={22} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={13} weight="bold">
                  {inv.from.name} invited you to {inv.game}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {inv.note}
                </Txt>
              </View>
              <Button label="Join" variant="light" size="sm" haptic="press" onPress={() => openGame(inv.gameId)} />
            </View>
          ))}
        </View>

        {(filter === 'All' || filter === 'Cozy') && (
          <>
            <SectionHeader title="Chill and go live" />
            <Txt size={13} color={colors.muted} style={styles.cozyNote}>
              Relaxed solo games. Go live while you play and let people drop in, chat and send gifts.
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

        <SectionHeader title={filter === 'All' ? 'Play now' : filter} action="See all" />
        <View style={styles.grid}>
          {shown.map((g) => (
            <GameCard key={g.id} game={g} width={cardWidth} />
          ))}
        </View>

        <SectionHeader title="Games in lives now" />
        <View style={styles.list}>
          {gameRooms.map((r) => (
            <Pressable key={r.title} onPress={() => router.push({ pathname: '/live/[id]', params: { id: r.id } })} style={styles.room}>
              <View>
                <Media source={r.thumb} style={styles.roomThumb} iconSize={24}>
                  <View style={styles.roomLive}>
                    <LiveBadge />
                  </View>
                </Media>
                <View style={styles.roomBadge}>
                  <GameLogo id={r.gameId} size={26} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold" numberOfLines={1}>
                  {r.title}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {r.watching} watching
                </Txt>
              </View>
              <View style={styles.watch}>
                <Txt size={13} weight="bold">
                  Watch
                </Txt>
              </View>
            </Pressable>
          ))}
        </View>

        <SectionHeader title="Top players this week" />
        <View style={[styles.list, { gap: 0 }]}>
          <View style={styles.board}>
            {leaderboard.map((l, i) => (
              <Pressable key={l.person.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/user/[id]', params: { id: l.person.id } })} style={[styles.boardRow, i < leaderboard.length - 1 && styles.boardLine]}>
                <Txt size={15} weight="display" color={i === 0 ? colors.yellow : colors.muted} style={{ width: 22 }}>
                  {i + 1}
                </Txt>
                <PersonAvatar person={l.person} size={36} ring="transparent" />
                <View style={{ flex: 1 }}>
                  <Txt weight="bold">{l.person.name}</Txt>
                  <View style={styles.row}>
                    <GameLogo id={l.gameId} size={16} />
                    <Txt size={12} color={colors.muted}>
                      {l.game} · {l.person.city}
                    </Txt>
                  </View>
                </View>
                <Txt size={13} weight="bold">
                  {l.score}
                </Txt>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
      </>
      )}
    </SafeAreaView>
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
  invite: { padding: 12, gap: 12, borderRadius: radius.md, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: gutter },
  game: { minHeight: 150, padding: 14, gap: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  gameTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gameFoot: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { gap: 8, paddingHorizontal: gutter },
  room: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surface },
  roomThumb: { width: 64, height: 64, borderRadius: 10 },
  roomLive: { position: 'absolute', left: 4, top: 4 },
  roomBadge: { position: 'absolute', right: -6, bottom: -6, borderRadius: 9, borderWidth: 2, borderColor: colors.surface },
  inviteBadge: { position: 'absolute', right: -4, bottom: -4, borderRadius: 7, borderWidth: 2, borderColor: colors.surface },
  watch: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
  board: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  boardLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
}));
