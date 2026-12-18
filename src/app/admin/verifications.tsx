import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ListSkeleton } from '@/components/skeleton';
import { PullRefresh } from '@/components/pull-refresh';
import { Empty, Header, PersonAvatar, TextTabs, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';
import { ago, ID_LABEL } from '@/lib/verification';
import type { Person } from '@/lib/types';
import { gutter } from '@/theme';

type VerificationRow = { id: string; person: Person; status: 'pending' | 'approved' | 'rejected'; idType: string; note: string | null; createdAt: string; reviewedAt: string | null; reviewedBy: string | null };

const TABS = ['Waiting', 'Approved', 'Declined'] as const;
type Tab = (typeof TABS)[number];
const STATUS: Record<Tab, VerificationRow['status']> = { Waiting: 'pending', Approved: 'approved', Declined: 'rejected' };

/** Blue tick requests for admins: waiting ones oldest first. */
export default function VerificationsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const [tab, setTab] = useState<Tab>(status === 'approved' ? 'Approved' : status === 'rejected' ? 'Declined' : 'Waiting');
  const query = useQuery({
    queryKey: ['admin-verifications', STATUS[tab]],
    queryFn: () => api<{ requests: VerificationRow[] }>(`/admin/verifications?status=${STATUS[tab]}`),
  });
  const rows = query.data?.requests ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Blue tick requests" />
      <TextTabs options={TABS} value={tab} onChange={setTab} />
      {query.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Empty icon="verified" title={tab === 'Waiting' ? 'Nothing waiting' : 'None yet'} note={tab === 'Waiting' ? 'New requests show up here, and you get a notification.' : undefined} />}
          renderItem={({ item: r }) => (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/admin/verification/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              <PersonAvatar person={r.person} size={46} ring="transparent" />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Txt weight="bold" numberOfLines={1}>
                  {r.person.name}
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {r.status === 'pending' ? `${ID_LABEL[r.idType] ?? r.idType} · sent ${ago(r.createdAt)}` : `${r.status === 'approved' ? 'Approved' : 'Declined'}${r.reviewedBy ? ` by ${r.reviewedBy}` : ''}${r.reviewedAt ? ` · ${ago(r.reviewedAt)}` : ''}`}
                </Txt>
                {r.status === 'rejected' && !!r.note && (
                  <Txt size={12} color={colors.muted} numberOfLines={2}>
                    “{r.note}”
                  </Txt>
                )}
              </View>
              <Icon name="chevron" size={16} color={colors.muted} />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 12 },
}));
