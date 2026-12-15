import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Empty, Header, PersonAvatar, Txt, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { gutter, radius } from '@/theme';

type Visit = { person: Person; at: string; via: string | null };

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
const VIA: Record<string, string> = { live: 'From your live', discover: 'From Discover', search: 'From search', nearby: 'From Nearby', story: 'From your story' };

/** Who viewed your profile, newest first. */
export default function VisitorsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { signedIn } = useSession();
  const query = useQuery({ queryKey: ['visitors'], enabled: signedIn, queryFn: () => api<{ visitors: Visit[] }>('/me/visitors') });
  const [openedAt] = useState(() => Date.now());
  const visits = query.data?.visitors ?? [];
  const week = visits.filter((v) => openedAt - new Date(v.at).getTime() < 7 * 86400_000).length;
  const fromLives = visits.filter((v) => v.via === 'live').length;

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Profile visitors" subtitle="Who checked you out" />
      {query.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={visits}
          keyExtractor={(v) => v.person.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          onRefresh={() => void query.refetch()}
          refreshing={query.isRefetching}
          ListHeaderComponent={
            <View style={styles.summary}>
              <Stat value={String(week)} label="This week" />
              <View style={styles.divider} />
              <Stat value={String(visits.length)} label="All visitors" />
              <View style={styles.divider} />
              <Stat value={String(fromLives)} label="From your lives" />
            </View>
          }
          ListEmptyComponent={<Empty icon="user" title="No visitors yet" note="Go live or post a story and people will come looking." />}
          renderItem={({ item: v }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/user/[id]', params: { id: v.person.id } })}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              <PersonAvatar person={v.person} size={48} ring="transparent" />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {v.person.name}
                  </Txt>
                  {v.person.verified && <VerifiedTick size={13} />}
                </View>
                <Txt size={12} color={colors.muted}>
                  {(v.via && VIA[v.via]) ?? 'Viewed your profile'} · {ago(v.at)}
                </Txt>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt size={18} weight="display">
        {value}
      </Txt>
      <Txt size={12} color={colors.muted}>
        {label}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  summary: { flexDirection: 'row', alignItems: 'center', margin: gutter, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  divider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10 },
}));
