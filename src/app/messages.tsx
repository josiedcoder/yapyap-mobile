import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Button, Empty, IconButton, PersonAvatar, PremiumBadge, SectionHeader, Txt, VerifiedTick } from '@/components/ui';
import { ListSkeleton } from '@/components/skeleton';
import { PullRefresh } from '@/components/pull-refresh';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { Conversation } from '@/lib/types';
import { gutter, radius } from '@/theme';

const open = (id: string) => router.push({ pathname: '/chat/[id]', params: { id } });

export default function MessagesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { signedIn, requireAuth } = useSession();
  const query = useQuery({
    queryKey: ['conversations'],
    enabled: signedIn,
    queryFn: () => api<{ conversations: Conversation[]; requests: number }>('/conversations'),
  });
  const list = query.data?.conversations ?? [];
  const requests = query.data?.requests ?? 0;
  const online = list.filter((c) => c.online);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} hitSlop={8} style={styles.back}>
          <Icon name="back" />
        </Pressable>
        <Txt size={22} weight="display" style={{ flex: 1 }}>
          Messages
        </Txt>
        <IconButton
          name="plus"
          label="New message"
          onPress={() => requireAuth('send messages') && router.push({ pathname: '/connections', params: { mode: 'message' } })}
        />
      </View>

      {!signedIn ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: gutter, gap: 12 }}>
          <Empty icon="chat" title="Chat with hosts and friends" note="Sign up to send messages, gifts and photos." />
          <Button label="Sign up" size="lg" block onPress={() => requireAuth('send messages')} />
        </View>
      ) : query.isPending ? (
        <ListSkeleton rows={8} style={{ paddingTop: 12 }} />
      ) : (
        <FlatList showsVerticalScrollIndicator={false}
          data={list}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
          ListHeaderComponent={
            <>
              {online.length > 0 && (
                <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.onlineRow}>
                  {online.map((c) => (
                    <Pressable key={c.id} accessibilityRole="button" onPress={() => open(c.id)} style={styles.onlineItem}>
                      <View>
                        <PersonAvatar person={c.person} size={56} ring="transparent" />
                        <View style={styles.onlineDot} />
                      </View>
                      <Txt size={11} weight="semibold" color={colors.muted} numberOfLines={1}>
                        {c.person.name.split(' ')[0]}
                      </Txt>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {requests > 0 && (
                <Pressable accessibilityRole="button" onPress={() => router.push('/requests')} style={styles.requests}>
                  <View style={styles.reqIcon}>
                    <Icon name="chat" size={20} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight="bold">Message requests</Txt>
                    <Txt size={12} color={colors.muted}>
                      {requests === 1 ? 'Someone you don’t follow wants to chat' : `${requests} people you don’t follow want to chat`}
                    </Txt>
                  </View>
                  <View style={styles.count}>
                    <Txt size={12} weight="bold" color={colors.bg}>
                      {requests}
                    </Txt>
                  </View>
                </Pressable>
              )}
              {list.length > 0 && <SectionHeader title="Chats" />}
            </>
          }
          ListEmptyComponent={<Empty icon="chat" title="No chats yet" note="Tap + to message someone you follow, or say hi to a host from their profile." />}
          renderItem={({ item: c }) => (
            <Pressable accessibilityRole="button" onPress={() => open(c.id)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
              <View>
                <PersonAvatar person={c.person} size={52} ring="transparent" />
                {c.online && <View style={styles.onlineDot} />}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.nameRow}>
                  <Txt weight="bold" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {c.person.name}
                  </Txt>
                  {c.person.verified && <VerifiedTick size={13} />}
                  {c.person.premium && <PremiumBadge size={13} />}
                </View>
                <Txt size={13} color={c.unread ? colors.text : colors.muted} weight={c.unread ? 'semibold' : 'regular'} numberOfLines={1}>
                  {!c.accepted && c.last.startsWith('You:') ? 'Request sent · ' : ''}
                  {c.last}
                </Txt>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Txt size={12} color={colors.muted}>
                  {c.time}
                </Txt>
                {!!c.unread && (
                  <View style={styles.count}>
                    <Txt size={11} weight="bold" color={colors.bg}>
                      {c.unread}
                    </Txt>
                  </View>
                )}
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
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 6 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  onlineRow: { gap: 14, paddingHorizontal: gutter, paddingVertical: 10 },
  onlineItem: { alignItems: 'center', gap: 6, width: 60 },
  onlineDot: { position: 'absolute', right: 1, bottom: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.bg },
  requests: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: gutter, marginTop: 6, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface },
  reqIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
}));
