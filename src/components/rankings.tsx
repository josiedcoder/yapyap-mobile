import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { Icon, type IconName } from '@/components/icon';
import { Chips, Coin, Empty, PersonAvatar, PremiumBadge, Star, TextTabs, Txt, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { PlayInviteSheet } from '@/components/play-invite';
import { PullRefresh } from '@/components/pull-refresh';
import { games as gameList } from '@/data/sample';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { compact, type Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

export const RANKING_KINDS = ['Top hosts', 'Top gifters', 'Top gamers'] as const;
export type RankingKind = (typeof RANKING_KINDS)[number];
const periods = ['Today', 'This week', 'All time'] as const;
type Period = (typeof periods)[number];
type Row = { rank: number; person: Person; score: number; played?: number };

/** Games with a winner, as the API ranks them. */
const RANKED = ['ludo', 'whot', 'chess', 'checkers', 'penalty', 'snakes', 'draw', 'truth-dare', 'basketball', 'bowling', 'golf', 'pool'];
const ALL_GAMES = 'All games';
const gameNames = [ALL_GAMES, ...RANKED.map((id) => gameList.find((g) => g.id === id)?.name ?? id)];
const gameIdOf = (name: string) => RANKED[gameNames.indexOf(name) - 1];

const MEDAL = ['#FFD21F', '#C9CED6', '#D99155'];
const KIND_ICON: Record<RankingKind, IconName> = { 'Top hosts': 'live', 'Top gifters': 'gift', 'Top gamers': 'games' };
const apiType: Record<RankingKind, string> = { 'Top hosts': 'hosts', 'Top gifters': 'gifters', 'Top gamers': 'games' };

/**
 * Leaderboards: hosts by Gold earned, gifters by coins given, gamers by wins (overall or one
 * game). `kinds` picks which boards show; with one, there are no tabs. `bottom` keeps the last
 * rows and your own row clear of a floating tab bar.
 */
export function RankingsBoard({ kinds = RANKING_KINDS, bottom = 0 }: { kinds?: readonly RankingKind[]; bottom?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [kind, setKind] = useState<RankingKind>(kinds[0]!);
  const [period, setPeriod] = useState<Period>('This week');
  const [game, setGame] = useState<string>(ALL_GAMES);
  const t = apiType[kind];
  const p = period === 'Today' ? 'day' : period === 'This week' ? 'week' : 'all';
  const g = t === 'games' ? gameIdOf(game) : undefined;
  const query = useQuery({
    queryKey: ['rankings', t, p, g ?? ''],
    placeholderData: (prev) => prev,
    queryFn: () => api<{ rows: Row[] }>(`/rankings?type=${t}&period=${p}${g ? `&game=${g}` : ''}`),
  });
  const rows = query.data?.rows ?? [];
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const mine = me ? rows.find((r) => r.person.id === me.id) : undefined;
  // Tapping someone opens their quick menu: invite them to play, or see their profile. Yourself: your profile.
  const [picked, setPicked] = useState<Person | null>(null);
  const open = (id: string) => {
    const person = rows.find((r) => r.person.id === id)?.person;
    if (!person || person.id === me?.id) return void router.push({ pathname: '/user/[id]', params: { id } });
    setPicked(person);
  };
  const note = t === 'hosts' ? 'Gold earned from gifts' : t === 'gifters' ? 'Coins spent on gifts' : 'Wins in games on YapLive';

  return (
    <View style={{ flex: 1 }}>
      {kinds.length > 1 && (
        <TextTabs
          options={kinds}
          value={kind}
          onChange={setKind}
          icon={(k, on) => <Icon name={KIND_ICON[k]} size={18} color={on ? colors.text : colors.muted} />}
        />
      )}
      {t === 'games' && (
        <TextTabs
          options={gameNames}
          value={game}
          onChange={setGame}
          icon={(name, on) =>
            name === ALL_GAMES ? (
              <Icon name="games" size={20} color={on ? colors.text : colors.muted} />
            ) : (
              <GameLogo id={gameIdOf(name)!} size={22} />
            )
          }
        />
      )}
      <Chips small options={periods} value={period} onChange={setPeriod} />
      {query.isPending ? (
        <ListSkeleton rows={9} />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          data={rest}
          keyExtractor={(r) => r.person.id}
          contentContainerStyle={{ paddingBottom: bottom + (mine ? 100 : 40) }}
          refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
          ListHeaderComponent={
            <>
              <Txt size={12} color={colors.muted} style={{ paddingHorizontal: gutter }}>
                {note}
              </Txt>
              {top.length ? (
                <View style={styles.podium}>
                  {[1, 0, 2].map((i) => {
                    const r = top[i];
                    if (!r) return <View key={i} style={{ flex: 1 }} />;
                    const first = i === 0;
                    return (
                      <Pressable key={r.person.id} accessibilityRole="button" onPress={() => open(r.person.id)} style={[styles.place, { marginTop: first ? 0 : 24 }]}>
                        <View>
                          <PersonAvatar person={r.person} size={first ? 84 : 64} ring={MEDAL[i]} />
                          <View style={[styles.medal, { backgroundColor: MEDAL[i] }]}>
                            <Txt size={12} weight="bold" color="#121212">
                              {i + 1}
                            </Txt>
                          </View>
                        </View>
                        <Txt weight="bold" numberOfLines={1} style={{ maxWidth: '100%', marginTop: 8 }}>
                          {r.person.name}
                        </Txt>
                        <Score n={r.score} type={t} />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </>
          }
          ListEmptyComponent={
            !top.length ? (
              <Empty
                icon="trophy"
                title="No one yet"
                note={t === 'hosts' ? 'Go live and get gifts to top this list.' : t === 'gifters' ? 'Send gifts in lives to top this list.' : 'Win games to top this list.'}
              />
            ) : undefined
          }
          renderItem={({ item: r }) => (
            <Pressable accessibilityRole="button" onPress={() => open(r.person.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              <Txt size={15} weight="display" color={colors.muted} style={{ width: 28 }}>
                {r.rank}
              </Txt>
              <PersonAvatar person={r.person} size={44} ring="transparent" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {r.person.name}
                  </Txt>
                  {r.person.verified && <VerifiedTick size={13} />}
                  {r.person.premium && <PremiumBadge size={13} />}
                </View>
                <Txt size={12} color={colors.muted}>
                  {t === 'games' && r.played ? (r.played === 1 ? '1 game played' : `${r.played} games played`) : r.person.level ? `Lv ${r.person.level}` : ''}
                </Txt>
              </View>
              <Score n={r.score} type={t} />
            </Pressable>
          )}
        />
      )}
      <PlayInviteSheet person={picked} onClose={() => setPicked(null)} />
      {mine && (
        <View style={[styles.me, { bottom: bottom + 16 }]}>
          <Txt size={15} weight="display" style={{ width: 28 }}>
            {mine.rank}
          </Txt>
          <PersonAvatar person={mine.person} size={40} ring="transparent" />
          <Txt weight="bold" style={{ flex: 1 }}>
            You
          </Txt>
          <Score n={mine.score} type={t} />
        </View>
      )}
    </View>
  );
}

function Score({ n, type }: { n: number; type: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.score}>
      {type === 'hosts' ? <Star size={15} /> : type === 'gifters' ? <Coin size={15} /> : <Icon name="trophy" size={15} color={colors.yellow} />}
      <Txt size={13} weight="bold">
        {compact(n)}
        {type === 'games' ? (n === 1 ? ' win' : ' wins') : ''}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  podium: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 20 },
  place: { flex: 1, alignItems: 'center', gap: 2 },
  medal: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  score: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
  me: { position: 'absolute', left: gutter, right: gutter, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
}));
