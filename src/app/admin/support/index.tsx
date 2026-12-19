import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { topicLabel } from '@/components/contact';
import { Icon } from '@/components/icon';
import { ListSkeleton } from '@/components/skeleton';
import { PullRefresh } from '@/components/pull-refresh';
import { Empty, Header, PersonAvatar, TextTabs, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { makeStyles, useColors } from '@/lib/theme';
import { ago } from '@/lib/verification';
import type { Person } from '@/lib/types';
import { gutter } from '@/theme';

type SupportChat = { id: string; person: Person; topic: string | null; status: 'open' | 'resolved'; last: { text: string; fromSupport: boolean } | null; unread: number; at: string };

const TABS = ['Open', 'Resolved', 'All'] as const;
type Tab = (typeof TABS)[number];

/** Support chats for admins: open ones first, newest activity on top. */
export default function SupportInboxScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [tab, setTab] = useState<Tab>('Open');
  const query = useQuery({
    queryKey: ['admin-support', tab],
    queryFn: () => api<{ chats: SupportChat[] }>(`/admin/support?status=${tab.toLowerCase()}`),
    refetchInterval: 15_000,
  });
  const rows = query.data?.chats ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Support inbox" />
      <TextTabs options={TABS} value={tab} onChange={setTab} />
      {query.isPending ? (
        <ListSkeleton />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={<Empty icon="chat" title={tab === 'Open' ? 'All caught up' : 'None yet'} note={tab === 'Open' ? 'New support chats show up here, and you get a notification.' : undefined} />}
          renderItem={({ item: r }) => (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/admin/support/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              <PersonAvatar person={r.person} size={46} ring="transparent" />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <View style={styles.line}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {r.person.name}
                  </Txt>
                  <View style={[styles.topic, r.topic === 'safety' && { backgroundColor: `${colors.alert}33` }]}>
                    <Txt size={11} weight="semibold" color={r.topic === 'safety' ? colors.alert : colors.muted}>
                      {topicLabel(r.topic)}
                    </Txt>
                  </View>
                </View>
                <Txt size={13} color={r.unread ? colors.text : colors.muted} weight={r.unread ? 'semibold' : undefined} numberOfLines={1}>
                  {r.last ? `${r.last.fromSupport ? 'You: ' : ''}${r.last.text}` : ''}
                </Txt>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Txt size={11} color={colors.muted}>
                  {ago(r.at)}
                </Txt>
                {r.unread > 0 ? (
                  <View style={styles.badge}>
                    <Txt size={11} weight="bold" color="#fff">
                      {r.unread}
                    </Txt>
                  </View>
                ) : r.status === 'resolved' ? (
                  <Icon name="check" size={14} color={colors.success} />
                ) : null}
              </View>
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
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  topic: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.surface2 },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.alert, alignItems: 'center', justifyContent: 'center' },
}));
