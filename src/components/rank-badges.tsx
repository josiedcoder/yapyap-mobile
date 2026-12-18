import { useQuery } from '@tanstack/react-query';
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

/** Gold, silver and bronze for the top three; the rest are plain. */
const MEDAL = ['#FFD21F', '#C9D1DC', '#D98B4A'];
const BOARD: Record<'hosts' | 'gifters' | 'games', { label: string; icon: IconName }> = {
  hosts: { label: 'Host', icon: 'mic' },
  gifters: { label: 'Gifter', icon: 'gift' },
  games: { label: 'Gamer', icon: 'trophy' },
};

/**
 * Awards for each top 10 place on the Rankings boards (hosts, gifters, gamers and every game),
 * best first, on one line that scrolls sideways. Games show their logo. Nothing until someone
 * makes a top 10. Tapping one opens Rankings.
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
      style={[styles.scroll, align === 'start' && { marginHorizontal: -gutter }]}
      contentContainerStyle={[styles.row, align === 'start' ? { paddingHorizontal: gutter } : { flexGrow: 1, justifyContent: 'center', paddingHorizontal: gutter }]}>
      {ranks.map((b) => {
        const medal = b.rank <= 3 ? MEDAL[b.rank - 1] : undefined;
        const when = b.period === 'week' ? 'This week' : 'All time';
        const label = b.game ? (games.find((g) => g.id === b.game)?.name ?? b.game) : BOARD[b.board].label;
        return (
          <Pressable
            key={`${b.board}-${b.game ?? ''}`}
            accessibilityRole="button"
            accessibilityLabel={`Number ${b.rank} ${label}, ${when.toLowerCase()}. Open Rankings`}
            onPress={() => router.push('/rankings')}
            style={[styles.badge, { borderColor: medal ?? colors.line }]}>
            <View>
              {b.game ? (
                <GameLogo id={b.game} size={30} />
              ) : (
                <View style={[styles.iconWrap, { backgroundColor: medal ? `${medal}26` : colors.surface2 }]}>
                  <Icon name={BOARD[b.board].icon} size={17} color={medal ?? colors.text} />
                </View>
              )}
              <View style={[styles.rank, { backgroundColor: medal ?? colors.surface2 }]}>
                <Txt size={9} weight="bold" color={medal ? '#121212' : colors.text}>
                  {b.rank}
                </Txt>
              </View>
            </View>
            <View>
              <Txt size={12} weight="bold" color={medal ?? colors.text} numberOfLines={1}>
                #{b.rank} {label}
              </Txt>
              <Txt size={10} color={colors.muted}>
                {when}
              </Txt>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) =>
  StyleSheet.create({
    scroll: { flexGrow: 0, alignSelf: 'stretch', marginTop: 2 },
    row: { gap: 8 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 6, paddingRight: 12, paddingVertical: 5, borderRadius: 22, borderWidth: 1, backgroundColor: colors.surface },
    iconWrap: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    rank: { position: 'absolute', right: -4, bottom: -3, minWidth: 15, height: 15, paddingHorizontal: 3, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.surface },
  }),
);
