import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chips, Coin, Empty, Header, PersonAvatar, PremiumBadge, Star, Txt, UnderlineTabs, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { compact, type Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

const types = ['Top hosts', 'Top gifters'] as const;
const periods = ['Today', 'This week', 'All time'] as const;
type Type = (typeof types)[number];
type Period = (typeof periods)[number];
type Row = { rank: number; person: Person; score: number };

const MEDAL = ['#FFD21F', '#C9CED6', '#D99155'];

/** Who earned the most Stars and who gave the most coins, like a leaderboard. */
export default function RankingsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const [type, setType] = useState<Type>('Top hosts');
  const [period, setPeriod] = useState<Period>('This week');
  const t = type === 'Top hosts' ? 'hosts' : 'gifters';
  const p = period === 'Today' ? 'day' : period === 'This week' ? 'week' : 'all';
  const query = useQuery({ queryKey: ['rankings', t, p], placeholderData: (prev) => prev, queryFn: () => api<{ rows: Row[] }>(`/rankings?type=${t}&period=${p}`) });
  const rows = query.data?.rows ?? [];
  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  const mine = me ? rows.find((r) => r.person.id === me.id) : undefined;
  const open = (id: string) => router.push({ pathname: '/user/[id]', params: { id } });

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Rankings" subtitle={t === 'hosts' ? 'Gold earned from gifts' : 'Coins spent on gifts'} />
      <UnderlineTabs options={types} value={type} onChange={setType} />
      <Chips options={periods} value={period} onChange={setPeriod} />
      {query.isPending ? (
        <ListSkeleton rows={9} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={rest}
          keyExtractor={(r) => r.person.id}
          contentContainerStyle={{ paddingBottom: mine ? 100 : 40 }}
          onRefresh={() => void query.refetch()}
          refreshing={query.isRefetching}
          ListHeaderComponent={
            top.length ? (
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
                      <Score n={r.score} stars={t === 'hosts'} />
                    </Pressable>
                  );
                })}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            !top.length ? (
              <Empty icon="trophy" title="No one yet" note={t === 'hosts' ? 'Go live and get gifts to top this list.' : 'Send gifts in lives to top this list.'} />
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
                {!!r.person.level && (
                  <Txt size={12} color={colors.muted}>
                    Lv {r.person.level}
                  </Txt>
                )}
              </View>
              <Score n={r.score} stars={t === 'hosts'} />
            </Pressable>
          )}
        />
      )}
      {mine && (
        <View style={styles.me}>
          <Txt size={15} weight="display" style={{ width: 28 }}>
            {mine.rank}
          </Txt>
          <PersonAvatar person={mine.person} size={40} ring="transparent" />
          <Txt weight="bold" style={{ flex: 1 }}>
            You
          </Txt>
          <Score n={mine.score} stars={t === 'hosts'} />
        </View>
      )}
    </SafeAreaView>
  );
}

function Score({ n, stars }: { n: number; stars: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.score}>
      {stars ? <Star size={15} /> : <Coin size={15} />}
      <Txt size={13} weight="bold">
        {compact(n)}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  podium: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 20 },
  place: { flex: 1, alignItems: 'center', gap: 2 },
  medal: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  score: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 8 },
  me: { position: 'absolute', left: gutter, right: gutter, bottom: 24, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
}));
