import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { GameLogo } from '@/components/game-logo';
import { Icon, type IconName } from '@/components/icon';
import { Txt } from '@/components/ui';
import { games } from '@/data/sample';
import { api } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

type RankBadge = { board: 'hosts' | 'gifters' | 'games'; game: string | null; period: 'week' | 'all'; rank: number };

/** Metal for the ring and ribbon: gold, silver, bronze, then a quiet steel for 4 to 10. */
const METAL: [string, string, string][] = [
  ['#FFF1A8', '#FFD21F', '#C98A0B'],
  ['#FFFFFF', '#C9D1DC', '#7E8896'],
  ['#FFD2A8', '#D98B4A', '#8A4D1E'],
];
const STEEL: [string, string, string] = ['#5A5A66', '#3A3A44', '#24242B'];
const BOARD: Record<'hosts' | 'gifters' | 'games', { label: string; icon: IconName }> = {
  hosts: { label: 'Top host', icon: 'mic' },
  gifters: { label: 'Top gifter', icon: 'gift' },
  games: { label: 'Top gamer', icon: 'trophy' },
};

/** Names that fit under a medal. */
const SHORT: Record<string, string> = { penalty: 'Penalty', snakes: 'Snakes', basketball: 'Basketball', 'truth-dare': 'Truth or Dare', draw: 'Draw & Guess', golf: 'Mini Golf' };

const RING = 58;

/**
 * Awards for each top 10 place on the Rankings boards (hosts, gifters, gamers and every game),
 * best first, as medals on one line that scrolls sideways: a metal ring (gold, silver, bronze,
 * steel), the game's logo or the board's icon inside, a ribbon with the place, the name under it.
 * Nothing until someone makes a top 10. Tapping one opens Rankings.
 */
export function RankBadges({ userId, align = 'center' }: { userId: string; align?: 'center' | 'start' }) {
  const styles = useStyles();
  const colors = useColors();
  const query = useQuery({
    queryKey: ['ranks', userId],
    queryFn: () => api<{ ranks: RankBadge[] }>(`/users/${encodeURIComponent(userId)}/ranks`),
    staleTime: 5 * 60_000,
  });
  const ranks = query.data?.ranks ?? [];
  if (!ranks.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.scroll, { marginHorizontal: -gutter }]}
      contentContainerStyle={[styles.row, align === 'center' && { flexGrow: 1, justifyContent: 'center' }]}>
      {ranks.map((b) => {
        const metal = b.rank <= 3 ? METAL[b.rank - 1]! : STEEL;
        const top3 = b.rank <= 3;
        const when = b.period === 'week' ? 'This week' : 'All time';
        const label = b.game ? (SHORT[b.game] ?? games.find((g) => g.id === b.game)?.name ?? b.game) : BOARD[b.board].label;
        return (
          <Pressable
            key={`${b.board}-${b.game ?? ''}`}
            accessibilityRole="button"
            accessibilityLabel={`Number ${b.rank} ${label}, ${when.toLowerCase()}. Open Rankings`}
            onPress={() => router.push('/rankings')}
            style={({ pressed }) => [styles.award, pressed && { opacity: 0.75 }]}>
            <View style={[styles.glow, top3 && { shadowColor: metal[1], backgroundColor: `${metal[1]}14` }]}>
              <LinearGradient colors={metal} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={styles.ring}>
                <View style={styles.inner}>
                  {b.game ? <GameLogo id={b.game} size={RING - 18} /> : <Icon name={BOARD[b.board].icon} size={22} color={top3 ? metal[1] : colors.text} />}
                </View>
              </LinearGradient>
              <LinearGradient colors={[metal[0], metal[1]]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.ribbon}>
                <Txt size={11} weight="display" color={top3 ? '#1A1206' : '#fff'}>
                  #{b.rank}
                </Txt>
              </LinearGradient>
            </View>
            <Txt size={11} weight="bold" numberOfLines={1} style={styles.name}>
              {label}
            </Txt>
            <Txt size={10} color={colors.muted}>
              {when}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    scroll: { flexGrow: 0, alignSelf: 'stretch', marginTop: 4 },
    row: { gap: 6, paddingHorizontal: gutter, paddingTop: 4 },
    award: { width: 78, alignItems: 'center', gap: 1 },
    glow: { width: RING + 8, height: RING + 8, borderRadius: (RING + 8) / 2, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.55, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, marginBottom: 8 },
    ring: { width: RING, height: RING, borderRadius: RING / 2, padding: 3 },
    inner: { flex: 1, borderRadius: RING / 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    ribbon: { position: 'absolute', bottom: -6, minWidth: 30, height: 18, paddingHorizontal: 7, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
    name: { maxWidth: 76, textAlign: 'center', marginTop: 2 },
  }),
);
