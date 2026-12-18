import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { games } from '@/data/sample';
import { api } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';

type RankBadge = { board: 'hosts' | 'gifters' | 'games'; game: string | null; period: 'week' | 'all'; rank: number };

const MEDAL = ['🥇', '🥈', '🥉'];
/** Gold, silver and bronze rims for the top three; the rest get a quiet one. */
const RIM = ['#FFD21F', '#C9D1DC', '#D98B4A'];

function labelOf(b: RankBadge) {
  if (b.board === 'hosts') return 'Host';
  if (b.board === 'gifters') return 'Gifter';
  if (!b.game) return 'Gamer';
  return games.find((g) => g.id === b.game)?.name ?? b.game;
}

/**
 * Badges for a top 10 place on the Rankings boards (hosts, gifters, gamers and each game),
 * best place first. Shows nothing until someone makes a top 10. Tapping opens Rankings.
 */
export function RankBadges({ userId, max = 4, align = 'center' }: { userId: string; max?: number; align?: 'center' | 'start' }) {
  const styles = useStyles();
  const colors = useColors();
  const query = useQuery({
    queryKey: ['ranks', userId],
    queryFn: () => api<{ ranks: RankBadge[] }>(`/users/${encodeURIComponent(userId)}/ranks`),
    staleTime: 5 * 60_000,
  });
  const ranks = (query.data?.ranks ?? []).slice(0, max);
  if (!ranks.length) return null;
  return (
    <View style={[styles.row, align === 'start' && { justifyContent: 'flex-start' }]}>
      {ranks.map((b) => {
        const top3 = b.rank <= 3;
        const when = b.period === 'week' ? 'this week' : 'all time';
        const label = labelOf(b);
        return (
          <Pressable
            key={`${b.board}-${b.game ?? ''}`}
            accessibilityRole="button"
            accessibilityLabel={`Number ${b.rank} ${label}, ${when}. Open Rankings`}
            onPress={() => router.push('/rankings')}
            style={[styles.badge, { borderColor: top3 ? RIM[b.rank - 1] : colors.line }]}>
            <Txt size={13}>{top3 ? MEDAL[b.rank - 1] : '🏆'}</Txt>
            <Txt size={12} weight="bold" color={top3 ? RIM[b.rank - 1] : colors.text}>
              #{b.rank} {label}
            </Txt>
            <Txt size={11} color={colors.muted}>
              {when}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 2 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, backgroundColor: colors.surface },
  }),
);
